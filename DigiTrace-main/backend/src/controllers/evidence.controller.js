import * as service from '../services/evidence.js';
import { checkEvidence } from '../validators/evidence.js';

export const upload = (db, storage, config) => async (req, res) => {
  const file = checkEvidence(req.file, req.body, config.allowedEvidenceTypes);
  res.status(201).json(await service.addEvidence(db, storage, {
    complaintId: req.params.complaintId, userId: req.user.id, file, buffer: req.file.buffer,
  }));
};

export const remove = (db, storage) => async (req, res) => {
  const { complaintId, evidenceId } = req.params;
  res.json(await service.deleteEvidence(db, storage, { complaintId, evidenceId, userId: req.user.id }));
};
