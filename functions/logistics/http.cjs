'use strict';

const {
  randomUUID,
  timingSafeEqual
} = require('node:crypto');
const {
  Fault,
  extractIntent,
  normalizeIntent,
  missing,
  actorOf
} = require('./core.cjs');
function createHandler({
  service,
  verifyIdToken,
  interpreter = {
    enabled: false
  },
  webhookSecret = () => '',
  sharedWebhookRouter = false,
  origins = ['https://farad.web.app', 'http://localhost:4173'],
  logger = () => {}
}) {
  return async function handler(req, res) {
    const started = Date.now(),
      requestId = randomUUID();
    let status = 500,
      route = 'unknown';
    res.setHeader('X-Request-ID', requestId);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Vary', 'Origin');
    try {
      const origin = req.headers.origin;
      if (origin && !origins.includes(origin)) throw new Fault(403, 'ORIGIN_NOT_ALLOWED', 'This origin is not allowed.');
      if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      if (req.method === 'OPTIONS') {
        status = 204;
        return res.status(status).end();
      }
      route = String(req.path || new URL(req.url || '/', 'https://farad.web.app').pathname).replace(/^\/api\/farad\/?/, '/').replace(/\/$/, '') || '/';
      if (route === '/health' && req.method === 'GET') {
        status = 200;
        return res.status(status).json({
          service: 'farad-logistics',
          version: 1,
          bookingProvider: 'verified_driver_network',
          externalSupplierConfigured: false
        });
      }
      if(route==='/drivers/highlights'&&req.method==='GET'){status=200;return res.status(status).json({ok:true,...await service.highlights()});}
      if (req.method === 'POST' && (!String(req.headers['content-type'] || '').startsWith('application/json') || Buffer.byteLength(JSON.stringify(req.body || {})) > 16384)) throw new Fault(400, 'INVALID_BODY', 'Use a JSON request smaller than 16 KB.');
      const body = req.body || {};
      if (typeof body !== 'object' || Array.isArray(body)) throw new Fault(400, 'INVALID_BODY', 'Expected a JSON object.');
      if (route === '/payments/webhook' && req.method === 'POST') {
        const expected = String(webhookSecret() || '');
        const given = String(req.headers['verif-hash'] || '');
        if (!expected) throw new Fault(503, 'WEBHOOK_UNCONFIGURED', 'Webhook verification is not configured.');
        if (!given || Buffer.byteLength(expected) !== Buffer.byteLength(given) || !timingSafeEqual(Buffer.from(expected), Buffer.from(given))) throw new Fault(401, 'WEBHOOK_INVALID', 'Invalid webhook authentication.');
        // A shared merchant can notify this endpoint about other products or
        // non-payment events. Authenticate every notification, then leave those
        // events untouched; only a known server-owned Farad intent can activate.
        if (sharedWebhookRouter && body.event !== 'charge.completed') {
          status = 200;
          return res.status(status).json({received:true,handled:false});
        }
        if (body.data?.status !== 'successful') {
          status = 200;
          return res.status(status).json({
            received: true,
            activated: false
          });
        }
        let result;
        try {
          result = await service.verifyPayment(null, body.data.tx_ref, String(body.data.id), {webhook:true});
        } catch (error) {
          if (!sharedWebhookRouter || error.code !== 'PAYMENT_NOT_FOUND') throw error;
          status = 200;
          return res.status(status).json({received:true,handled:false});
        }
        status = 200;
        return res.status(status).json(result);
      }
      const bearer = String(req.headers.authorization || '').match(/^Bearer (\S+)$/);
      if (!bearer) throw new Fault(401, 'AUTH_REQUIRED', 'Sign in to continue.');
      let decoded;
      try {
        decoded = await verifyIdToken(bearer[1], true, req);
      } catch {
        throw new Fault(401, 'AUTH_REQUIRED', 'Your session expired. Sign in again.');
      }
      const actor = actorOf({
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: decoded.email_verified === true,
        name: decoded.name || '',
        picture: decoded.picture || '',
        admin: decoded.admin === true
      });
      await service.rate(actor);
      let result;
      if(route==='/account/deletion' && service.accountDeletion){
        if(req.method==='POST')result=await service.accountDeletion.request(actor,body,decoded.auth_time);
        else if(req.method==='GET')result=await service.accountDeletion.status(actor);
        else throw new Fault(405,'METHOD_NOT_ALLOWED','Use GET or POST.');
        status=200;return res.status(status).json({ok:true,...result});
      }
      if(route==='/drivers/public-profile'&&req.method==='POST'){result=await service.publicProfile(actor,body);status=200;return res.status(status).json({ok:true,...result});}
      if(route==='/staging/account'&&req.method==='POST'&&typeof service.stagingAccount==='function'){result={account:await service.stagingAccount(actor,body.role)};} else if (route === '/intent' && req.method === 'POST') {
        const local = extractIntent(body.message, body.previous, Date.now(), body.answerTo);
        result = local;
        const used=await service.consumeUsage(actor, "aiCommands");
        result.usage=used;
        if (interpreter.enabled) {
          try {
            const proposed = await interpreter.extract(body.message, local.intent);
            if (proposed) {
              const intent = normalizeIntent({
                ...proposed,
                ...Object.fromEntries(Object.entries(local.intent).filter(([, v]) => v !== '' && v !== null))
              });
              result = {
                ...local,
                intent,
                missing: missing(intent),
                engine: 'model-assisted-proposal',
                usage: used
              };
            }
          } catch {
            result = {
              ...local,
              notice: 'I can still help with the details you type. Please check the proposed trip.'
            };
          }
        }
      } else if (route === '/quotes' && req.method === 'POST') result = await service.quotes(actor, body.intent);else if (route === '/bookings' && req.method === 'POST') result = await service.book(actor, body);else if (route === '/bookings' && req.method === 'GET') result = await service.list(actor);else if (/^\/bookings\/[\w-]+$/.test(route) && req.method === 'GET') result = await service.getBooking(actor, route.split('/')[2]);else if (/^\/bookings\/[\w-]+\/(accept|reject|cancel|en_route|arrived|in_transit|completed)$/.test(route) && req.method === 'POST') {
        const parts = route.split('/');
        result = await service.transition(actor, parts[2], parts[3]);
      } else if (/^\/bookings\/[\w-]+\/tracking$/.test(route) && req.method === 'POST') result = await service.tracking(actor, route.split('/')[2], body);else if (/^\/bookings\/[\w-]+\/refund$/.test(route) && req.method === 'POST') result = await service.refund(actor, route.split('/')[2]);else if (route === '/drivers/profile' && req.method === 'POST') result = await service.driverProfile(actor, body);else if (route === '/drivers/review' && req.method === 'POST') result = await service.reviewDriver(actor, body);else if (route === '/drivers/availability' && req.method === 'POST') result = await service.availability(actor, body.available);else if (route === '/subscription' && req.method === 'GET') result = await service.subscription(actor);else if (route === '/payments/intents' && req.method === 'POST') result = await service.paymentIntent(actor, body);else if (route === '/payments/verify' && req.method === 'POST') result = await service.verifyPayment(actor, body.reference, body.transactionId == null ? '' : String(body.transactionId));else throw new Fault(404, 'NOT_FOUND', 'This endpoint is not available.');
      status = 200;
      return res.status(status).json({
        ok: true,
        ...result
      });
    } catch (error) {
      status = error instanceof Fault ? error.status : 500;
      if (status === 429) res.setHeader('Retry-After', '60');
      return res.status(status).json({
        ok: false,
        error: {
          code: error instanceof Fault ? error.code : 'INTERNAL_ERROR',
          message: error instanceof Fault ? error.message : 'The request could not be completed. Please retry or contact support.',
          requestId
        }
      });
    } finally {
      logger({
        event: 'farad_request',
        requestId,
        route: /^\/bookings\/[\w-]+(?:\/(?:accept|reject|cancel|en_route|arrived|in_transit|completed|tracking|refund))?$/.test(route) ? route.replace(/\/bookings\/[^/]+/, '/bookings/:id') : ['/intent', '/quotes', '/bookings', '/drivers/profile', '/drivers/review', '/drivers/availability', '/subscription', '/payments/intents', '/payments/verify', '/payments/webhook', '/health'].includes(route) ? route : '/unknown',
        method: req.method,
        status,
        durationMs: Date.now() - started
      });
    }
  };
}
module.exports = {
  createHandler
};
