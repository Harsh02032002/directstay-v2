# Hotel Website Builder

Hotels build and publish their own website from **Website Builder** in the admin sidebar. Bookings made on the
website go straight into the hotel's PMS (status *Pending*, source *Website*, pay at hotel). There is no separate
room or rate database: availability and prices come from the PMS rooms and bookings, and the room is picked and
priced inside the state lock, so two guests cannot book the last room.

## What works right after a normal deploy

Nothing extra is needed on the server for this:

- Builder: 7 templates, pages, sections, design, SEO, blog, photos, versions (undo/redo, draft, publish, restore).
- Public site at `https://directstay.online/site/<slug>` (with its own `robots.txt` and `sitemap.xml`).
- Booking from the site, confirmation page with a private link, guest cancellation, enquiry form.
- SuperAdmin → **Hotel Websites**: list, suspend/restore, builder access, storage limit, templates on/off.

Custom domains (`www.hotelname.com`) and free subdomains (`hotelname.directstay.online`) are **off** until the
server steps below are done. Until then the Domain tab says "Coming soon".

## Environment variables (all optional)

| Variable | Default | Meaning |
|---|---|---|
| `WEBSITE_ROOT_DOMAIN` | `directstay.online` | Main domain; subdomains are `<slug>.<root>` |
| `PUBLIC_APP_URL` | `https://<root>` | Used in links and canonical URLs |
| `WEBSITE_SUBDOMAINS` | off | `1` = use `https://<slug>.<root>` as the site address |
| `WEBSITE_CUSTOM_DOMAINS` | off | `1` = hotels can connect their own domain |
| `WEBSITE_DNS_CNAME` | `sites.<root>` | CNAME target shown to hotels |
| `WEBSITE_DNS_IP` | (none) | Comma-separated server IPs shown as A records |

## Turning on subdomains and custom domains (one-time server setup)

Every hotel domain needs its own SSL certificate. Caddy issues them automatically ("on-demand TLS"), but only for
domains the app says belong to a hotel: it asks `GET /api/website/tls-ask?domain=...`, which answers 200 for a
verified domain or a known subdomain and 404 for anything else.

Caddy must own ports 80 and 443, so Apache moves to an internal port and Caddy forwards the other PHP site to it.
Take a backup and do this at a quiet time.

1. **DNS** (at the domain provider for `directstay.online`):
   - `A  sites  → <server IP>`
   - `A  *      → <server IP>` (wildcard, for `hotelname.directstay.online`)
2. **Move Apache off 80/443**: change `Listen 80` to `Listen 127.0.0.1:8080` in `/etc/apache2/ports.conf`, remove
   or comment out `Listen 443`, change the PHP site's `<VirtualHost *:80>` to `<VirtualHost 127.0.0.1:8080>`, and
   disable its SSL vhost (Caddy will do SSL for it). Disable the DirectStay Apache vhosts (Caddy replaces them).
3. **Install Caddy** (official Debian/Ubuntu package from caddyserver.com) and use this `/etc/caddy/Caddyfile`
   (replace `phpsite.example` with the PHP site's domain):

   ```
   {
     on_demand_tls {
       ask http://127.0.0.1:3006/api/website/tls-ask
     }
   }

   directstay.online, www.directstay.online {
     reverse_proxy 127.0.0.1:3006
   }

   phpsite.example, www.phpsite.example {
     reverse_proxy 127.0.0.1:8080
   }

   https:// {
     tls {
       on_demand
     }
     reverse_proxy 127.0.0.1:3006
   }
   ```
4. `systemctl restart apache2 && systemctl restart caddy`, then check `https://directstay.online` and the PHP site.
5. Add to the DirectStay `.env`, then `pm2 reload directstay-v2 --update-env`:
   ```
   WEBSITE_SUBDOMAINS=1
   WEBSITE_CUSTOM_DOMAINS=1
   WEBSITE_DNS_IP=<server IP>
   ```

### How a hotel connects its domain

1. Website Builder → Domain → enter `www.hotelname.com`.
2. Add the two records shown (a TXT record `_directstay.www.hotelname.com` with the token, and a CNAME to
   `sites.directstay.online` or A records to the server IP) at their domain provider.
3. Press **Check**. Once verified the domain serves the site; Caddy gets the certificate on the first visit and
   renews it automatically. The old `/site/<slug>` and subdomain addresses redirect (301) to the primary domain, and
   canonical URLs, `robots.txt` and `sitemap.xml` use the primary domain, so search engines index one address.
4. **Disconnect** removes the domain; the free address keeps working.
