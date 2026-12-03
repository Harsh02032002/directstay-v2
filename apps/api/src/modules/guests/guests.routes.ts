import { Router } from 'express';
import { defineRoute } from '../../openapi/defineRoute';
import type { GuestsService } from './guests.service';
import { GuestIdParams, GuestInputSchema, GuestListQuery, GuestPatchSchema, GuestSummarySchema } from './guests.schema';
import type { RequestHandler } from 'express';

export const GUESTS_MOUNT = '/api/v2/guests';

/** HTTP only: validated input in, service call, standard envelope out. */
export function guestsRouter(service: GuestsService, opts: { idempotency?: RequestHandler } = {}): Router {
  const r = Router();
  const tag = 'Guests';
  defineRoute(r, GUESTS_MOUNT, { method: 'get', path: '/', tag, summary: 'List guest profiles (paged, searchable by name / company / e-mail / mobile)', query: GuestListQuery, response: GuestSummarySchema, paginated: true }, async (req, res) => {
    const page = await service.listPage(req.auth!.hotelId, req.valid!.query);
    res.json({ success: true, ...page });
  });
  defineRoute(r, GUESTS_MOUNT, { method: 'get', path: '/:id', tag, summary: 'One guest profile, with ID photos', params: GuestIdParams }, async (req, res) => {
    res.json({ success: true, data: await service.get(req.auth!.hotelId, req.valid!.params.id) });
  });
  defineRoute(
    r,
    GUESTS_MOUNT,
    { method: 'post', path: '/', tag, summary: 'Create a guest (an existing profile with the same mobile is updated instead)', body: GuestInputSchema, idempotency: 'optional', middleware: opts.idempotency ? [opts.idempotency] : [] },
    async (req, res) => {
      res.status(201).json(await service.create(req.auth!.hotelId, req.body));
    }
  );
  defineRoute(r, GUESTS_MOUNT, { method: 'patch', path: '/:id', tag, summary: 'Update a guest', params: GuestIdParams, body: GuestPatchSchema }, async (req, res) => {
    res.json(await service.update(req.auth!.hotelId, req.valid!.params.id, req.body));
  });
  defineRoute(r, GUESTS_MOUNT, { method: 'delete', path: '/:id', tag, summary: 'Delete a guest (soft delete; history is kept)', params: GuestIdParams }, async (req, res) => {
    res.json(await service.remove(req.auth!.hotelId, req.valid!.params.id));
  });
  return r;
}
