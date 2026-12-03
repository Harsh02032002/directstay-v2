import { Router } from 'express';
import { asyncHandler } from '../../middleware/errors';
import type { GuestsService } from './guests.service';

/** HTTP only: read the request, call the service, send the result. */
export function guestsRouter(service: GuestsService): Router {
  const r = Router();
  r.get('/', asyncHandler(async (req, res) => {
    res.json({ ok: true, data: await service.list(req.auth!.hotelId) });
  }));
  r.post('/', asyncHandler(async (req, res) => {
    res.status(201).json(await service.create(req.auth!.hotelId, req.body || {}));
  }));
  r.patch('/:id', asyncHandler(async (req, res) => {
    res.json(await service.update(req.auth!.hotelId, req.params.id, req.body || {}));
  }));
  r.delete('/:id', asyncHandler(async (req, res) => {
    res.json(await service.remove(req.auth!.hotelId, req.params.id));
  }));
  return r;
}
