import * as service from '../services/complaints.js';
import { checkComplaint } from '../validators/complaint.js';

// Responses use the API Contract shapes, not the success wrapper.
export const create = (db) => async (req, res) => {
  res.status(201).json(await service.createComplaint(db, req.user, checkComplaint(req.body)));
};

export const list = (db) => async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await service.myComplaints(db, req.user));
};

export const details = (db) => async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await service.complaintDetails(db, req.user, req.params.complaintId));
};
