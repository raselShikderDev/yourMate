# App Roles & Demo Buttons

This document records the demo login buttons available in the app and which role
each signs in as. No credentials are recorded.

## Demo login buttons (role name and page only)

| Role | Page | Button label |
|------|------|--------------|
| ADMIN | `/login` (and account page) | "Admin — Access the admin dashboard for order management." |
| CUSTOMER | `/login` (and account page) | "Customer — Browse, add to cart, and check out as a shopper." |
| STAFF | `/login` (and account page) | "Staff — Open the order desk and manage incoming orders." |

All three roles are reachable from the "Quick sign in" modal on the `/login`
page. Demo login is a read/session operation and is permitted in read-only mode.

**Note:** Demo sessions are for local and staging review only. If a demo button
appears in a production build, record it as an open issue. Do not remove it.
