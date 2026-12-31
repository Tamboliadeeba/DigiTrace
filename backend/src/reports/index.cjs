'use strict';
const { createReportRouter } = require('./report.routes.cjs');
const { createReportService } = require('./report.service.cjs');
const { createReportRepository } = require('./report.repository.cjs');

module.exports = { createReportRouter, createReportService, createReportRepository };
