# Prae SDK preview

JavaScript and Python clients for the existing Prae API. These are source previews, not published npm/PyPI packages. No new service or hosting subscription is needed. Keep customer keys in your server environment, never in a mobile app or public webpage. Provider keys are never customer keys.

```js
import {PraeClient} from './javascript/index.js';
const prae = new PraeClient({apiKey: process.env.PRAE_API_KEY});
const result = await prae.time('Africa/Lagos');
```

```python
import os
from prae_sdk import PraeClient
prae = PraeClient(api_key=os.environ['PRAE_API_KEY'])
result = prae.time('Africa/Lagos')
```

Supported helpers: health, text operations, time, currency and AI when the caller's plan and configured provider allow it. `ai(body)` accepts the documented gateway request object; it does not promise that every third-party model is available. Account usage requires the account's short-lived Firebase ID token, not an upstream provider key. The existing website handles sign-in and verified Flutterwave checkout.

All limits and prices remain enforced by the server. Clients use timeouts, bounded replies and safe errors; they never treat a payment callback as proof of payment. Do not automatically retry purchases, key rotation or other writes.

Model hosting, vision, speech, embeddings and robotics are not implemented by these helpers. They remain product development work, subject to provider availability, commercial permission, operational requirements and free-tier capacity. An SDK does not create compute capacity or an independent foundation model. Use the existing API endpoint; no new paid infrastructure was created.

Run JavaScript checks from the repository root: `node --test tests/sdk.test.cjs`. Python uses the standard library. Confirm package ownership and licensing before publishing a package registry release; no registry publication is claimed.
