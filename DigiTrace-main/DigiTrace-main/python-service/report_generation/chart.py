"""Static vector drawing of the most relevant part of the account network."""
import math

import networkx as nx
from reportlab.graphics.shapes import Circle, Drawing, Line, Polygon, Rect, String

from . import styles

MAX_DRAWN = 24
WIDTH, LEGEND, ROW = 483, 24, 40
FILL = {"HIGH": styles.GOLD, "MEDIUM": styles.CYAN, "LOW": styles.PALE, None: styles.WHITE}


def choose_accounts(graph):
    """HIGH accounts and indicator accounts first, then their neighbours."""
    nodes = {n["id"]: n for n in graph["nodes"]}
    flagged = {a for i in graph["indicators"] for a in i["accountIds"]}

    def rank(account):
        n = nodes[account]
        return (n["riskLevel"] != "HIGH", account not in flagged,
                -(n["riskScore"] or 0), -n["totalVolume"], account)

    seeds = sorted((a for a in nodes if a in flagged or nodes[a]["riskLevel"] == "HIGH"),
                   key=rank) or sorted(nodes, key=rank)
    neighbours = {}
    for e in graph["edges"]:
        if e["source"] != e["target"]:
            neighbours.setdefault(e["source"], set()).add(e["target"])
            neighbours.setdefault(e["target"], set()).add(e["source"])

    # Take each important account together with some of its contacts, so the
    # diagram shows real links and not a row of unconnected dots.
    chosen, seen = [], set()
    for seed in seeds:
        near = sorted(neighbours.get(seed, ()), key=rank)
        group = [seed] if seed not in seen else []
        group += [n for n in near if n not in seen][:5]
        if len(chosen) + len(group) > MAX_DRAWN:
            group = group[:MAX_DRAWN - len(chosen)]
        if len(group) == 1 and neighbours.get(group[0]) and not neighbours[group[0]] & seen:
            continue   # no room left to show any of its links
        chosen += group
        seen.update(group)
        if len(chosen) >= MAX_DRAWN:
            break
    return chosen


def flow_layout(chosen, links):
    """Left-to-right layers, so money reads from senders to receivers.
    Accounts that send money in a circle share one column."""
    network = nx.DiGraph()
    network.add_nodes_from(chosen)
    network.add_edges_from(links)
    condensed = nx.condensation(network)
    layer = {}
    for component in nx.topological_sort(condensed):
        before = [layer[p] for p in condensed.predecessors(component)]
        layer[component] = max(before) + 1 if before else 0
    columns = {}
    for component in condensed:
        columns.setdefault(layer[component], []).extend(
            sorted(condensed.nodes[component]["members"]))

    crowded = any(len(column) > 10 for column in columns.values())
    if len(columns) > 7 or crowded:   # a circle keeps the labels apart
        cx, cy, r = WIDTH / 2, 200, 150
        step = 2 * math.pi / len(chosen)
        ordered = [a for index in sorted(columns) for a in sorted(columns[index])]
        return {a: (cx + r * 1.35 * math.cos(i * step), cy + r * math.sin(i * step))
                for i, a in enumerate(ordered)}, 375

    rows = max((len(c) for c in columns.values()), default=1)
    height = max(230, rows * ROW + LEGEND + 30)
    usable = height - LEGEND - 30
    pos = {}
    for index in sorted(columns):
        def average_sender(account):   # keep receivers near their senders
            ys = [pos[a][1] for a, b in links if b == account and a in pos]
            return (-sum(ys) / len(ys) if ys else 0, account)

        column = sorted(columns[index], key=average_sender)
        x = WIDTH / 2 if len(columns) == 1 else 40 + index * (WIDTH - 80) / (len(columns) - 1)
        for row, account in enumerate(column):
            stagger = (index % 2) * 8          # avoids arrows running through nodes
            pos[account] = (x, LEGEND + 20 + usable * (len(column) - row - 0.5)
                            / len(column) - stagger)
    return pos, height


def draw_network(graph, clean):
    """Returns (Drawing, number of accounts drawn)."""
    chosen = choose_accounts(graph)
    levels = {n["id"]: n["riskLevel"] for n in graph["nodes"]}
    links = {}
    for e in graph["edges"]:
        if e["source"] in levels and e["source"] in chosen and e["target"] in chosen \
                and e["source"] != e["target"]:
            key = (e["source"], e["target"])
            links[key] = links.get(key, 0) + 1

    pos, height = flow_layout(chosen, links)

    drawing = Drawing(WIDTH, height)
    drawing.add(Rect(0, 0, WIDTH, height, fillColor=None, strokeColor=styles.PALE))
    radius = 9
    for (source, target), count in links.items():
        (x1, y1), (x2, y2) = pos[source], pos[target]
        length = math.hypot(x2 - x1, y2 - y1) or 1
        ux, uy = (x2 - x1) / length, (y2 - y1) / length
        shift = 3 if (target, source) in links else 0   # separate two-way links
        x1, y1, x2, y2 = x1 - uy * shift, y1 + ux * shift, x2 - uy * shift, y2 + ux * shift
        tip_x, tip_y = x2 - ux * radius, y2 - uy * radius
        drawing.add(Line(x1 + ux * radius, y1 + uy * radius, tip_x, tip_y,
                         strokeColor=styles.BLUE, strokeWidth=0.9))
        drawing.add(Polygon([tip_x, tip_y,
                             tip_x - ux * 7 - uy * 3, tip_y - uy * 7 + ux * 3,
                             tip_x - ux * 7 + uy * 3, tip_y - uy * 7 - ux * 3],
                            fillColor=styles.BLUE, strokeColor=None))
        if count > 1:
            drawing.add(String((x1 + x2) / 2, (y1 + y2) / 2 + 3, f"x{count}",
                               fontName=styles.FONT, fontSize=7, fillColor=styles.TEXT,
                               textAnchor="middle"))
    for account, (x, y) in pos.items():
        drawing.add(Circle(x, y, radius, fillColor=FILL.get(levels[account], styles.WHITE),
                           strokeColor=styles.NAVY,
                           strokeWidth=2 if levels[account] == "HIGH" else 0.8))
        label = clean(account)
        label = label if len(label) <= 16 else label[:7] + "..." + label[-6:]
        drawing.add(String(x, y - radius - 9, label, fontName=styles.FONT, fontSize=7,
                           fillColor=styles.TEXT, textAnchor="middle"))
    for index, (name, level) in enumerate(
            [("HIGH", "HIGH"), ("MEDIUM", "MEDIUM"), ("LOW", "LOW"), ("Not scored", None)]):
        x = 16 + index * 90
        drawing.add(Circle(x, 12, 5, fillColor=FILL[level], strokeColor=styles.NAVY,
                           strokeWidth=2 if level == "HIGH" else 0.8))
        drawing.add(String(x + 9, 9, name, fontName=styles.FONT, fontSize=7.5,
                           fillColor=styles.TEXT))
    return drawing, len(chosen)
