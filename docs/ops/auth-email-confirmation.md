# Supabase email confirmation rollout (#363)

The maintainer should coordinate the deployment with the template change after B2 cookie sessions are live. Pause invitations and resets during the switch. Allow outstanding links to expire if possible. Previously sent links stop working after the switch. Reissue pending invitations and tell affected users to request fresh resets.

In Supabase Dashboard, open Authentication > URL Configuration. Set Site URL to the app origin without a trailing slash. Under Redirect URLs add the following entries for production and each trusted preview origin, replacing the example hosts.

- `https://app.example.org/auth/confirm`
- `https://app.example.org/auth/confirm?next=/auth/accept-invite`
- `https://app.example.org/auth/confirm?next=/auth/reset-password`
- `https://app.example.org/auth/confirm?next=%2Fauth%2Freset-password`
- `https://preview.example.org/auth/confirm` and the same query variants

Under Authentication > Email Templates replace the action href in each template. Keep the existing email copy.

| Template | Action URL |
| --- | --- |
| Invite user | `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite` |
| Reset password | `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery` |
| Magic link | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink&next=/dashboard` |

The Invite and Reset templates must build on `{{ .RedirectTo }}` and must not hardcode `next`. The app always sends a `redirectTo` of the form `<origin>/auth/confirm?next=…`, which is why the template joins with `&`. The same Reset template serves two flows: a self-service reset (`next=/auth/reset-password`) and the re-invite of an existing member account, where `deliverInvitation` falls back to `resetPasswordForEmail` with `next=/auth/accept-invite`. A hardcoded `next=/auth/reset-password` would send re-invited members to the reset page, and they would never reach `/auth/accept-invite`, the only place membership is activated.

Supabase only honours a `redirectTo` that matches the Redirect URLs list above. Otherwise it substitutes the Site URL, which yields a broken `https://host&token_hash=…` link. If a link looks like that, the calling origin is missing from the allow list. The host still comes only from allow-listed entries. Use a separate preview project with its own Site URL to test preview cookies. Admin-generated links already include the hashed token and bypass email templates.

Deploy the callback and update templates in the same window. In a clean browser open a fresh invite, recovery and magic link. Verify the expected destination, a session after reload and no token in the address bar. Reopen each link and check the expired or already used message. Test member resend (including re-inviting an existing account, which must land on accept-invite) and POC handover before resuming delivery. Keep token hashes out of logs and screenshots.

See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).
