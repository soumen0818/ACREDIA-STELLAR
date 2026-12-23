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
| Invite user | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/accept-invite` |
| Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/reset-password` |
| Magic link | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink&next=/dashboard` |

SiteURL fixes the destination host even when a preview is allow-listed. Use a separate preview project with its own Site URL to test preview cookies. The reset template also handles existing member accounts. Admin-generated links already include the hashed token and bypass email templates.

Deploy the callback and update templates in the same window. In a clean browser open a fresh invite, recovery and magic link. Verify the expected destination, a session after reload and no token in the address bar. Reopen each link and check the expired or already used message. Test member resend and POC handover before resuming delivery. Keep token hashes out of logs and screenshots.

See [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).
