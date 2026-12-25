import { json, type RequestHandler } from 'express';

// 500 notes of 1000 three-byte Vietnamese characters plus row metadata.
const parse = json({ limit: '1600kb' });
// Nest detects global parsers by function name. Keep its default JSON
// parser registered for all other endpoints.
export const importBodyParser: RequestHandler = (req, res, next) =>
  parse(req, res, next);
