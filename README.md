# SwiftRoute: Logistics & Delivery REST API

Backend for a delivery startup. Customers register, book and track parcels. Admins manage shipments, riders and delivery status.

**Live API:** `ADD_YOUR_LIVE_URL_HERE`
**Author:** Hamza Akbar
**Stack:** Node.js, Express 5, MongoDB (Mongoose), JWT, bcryptjs, Zod, Helmet, CORS, rate limiting

## Product vision and unique features
Small online sellers depend on Cash on Delivery, and two common pain points are fake "delivered" updates and unclear COD money.

1. **OTP proof of delivery with rider assignment.** A rider must be assigned before a parcel goes Out for Delivery. A 4-digit OTP is then created. The customer (sender) reads it from the API and shares it with the receiver, who tells the rider. The parcel can be marked Delivered only with that OTP (5 attempts).
2. **COD tracking and settlement.** Each COD parcel moves `Pending → Collected → Settled`. Stats show how much money is collected but not yet paid to sellers.

The OTP is shown through the API. SMS delivery and a separate rider login are not included; the admin (dispatcher) enters the OTP reported by the rider.

## Setup
```bash
npm install
cp .env.example .env   # then edit the values
npm run seed           # demo admin, customer and rider
npm run dev
```

| Variable | Meaning |
|---|---|
| `NODE_ENV` | `production` hides error stacks |
| `PORT` | Server port (default 5000) |
| `MONGO_URI` | Local or Atlas connection string |
| `JWT_SECRET` | Long random string |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `CORS_ORIGIN` | Allowed origin |
| `SEED_ADMIN_PASSWORD`, `SEED_CUSTOMER_PASSWORD` | Demo passwords used by the seed |

### Demo credentials (demo data only)
| Role | Email | Password |
|---|---|---|
| Admin | admin@swiftroute.demo | Admin@123 |
| Customer | customer@swiftroute.demo | Customer@123 |

## Database design
- **User:** `password` is hashed and `select: false`. `role` is never accepted from the client.
- **Shipment:** `sender` and `receiver` are embedded so a booking keeps the details as they were. `history` is an embedded audit trail, read together with the shipment. `trackingId` is unique; `user` and `status` are indexed.
- **Rider:** separate collection referenced by `Shipment.rider`, because one rider handles many parcels.

## Business rules
- **Price (PKR), calculated on the server.** Standard: 200 for the first kg + 100 per extra started kg. Express: 350 + 150.
- **Status flow:** `Pending → Picked Up → In Transit → Out for Delivery → Delivered`. Cancel is possible before Out for Delivery. A failed attempt goes back to In Transit.
- Customers can cancel only their own `Pending` shipments.
- **Revenue** is the sum of delivery charges of delivered parcels. COD goods value is not revenue.
- A shipment with collected, unsettled COD cannot be deleted.
- Public tracking shows cities and timeline only. Timeline notes are public, so keep private details out of them.

## Endpoints
Private routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Private |
| GET | /api/shipments/track/:trackingId | Public |
| POST | /api/shipments | Private |
| GET | /api/shipments/my-shipments?status= | Private |
| PATCH | /api/shipments/:id/cancel | Owner |
| GET | /api/shipments/:id/otp | Owner |
| GET | /api/admin/stats | Admin |
| GET | /api/admin/shipments?status=&search=&page=&limit= | Admin |
| PATCH | /api/admin/shipments/:id/status | Admin |
| PATCH | /api/admin/shipments/:id/assign-rider | Admin |
| PATCH | /api/admin/shipments/:id/settle-cod | Admin |
| DELETE | /api/admin/shipments/:id | Admin |
| POST, GET | /api/admin/riders | Admin |

## Sample requests and responses
Responses are shortened.

**POST /api/auth/register**
```json
{ "name": "Ali", "email": "ali@example.com", "password": "Secret123", "phone": "03001234567" }
```
`201` `{ "success": true, "token": "<jwt>", "user": { "_id": "...", "name": "Ali", "role": "customer" } }`

**POST /api/auth/login**
```json
{ "email": "ali@example.com", "password": "Secret123" }
```
`200` same shape as register.

**GET /api/auth/me** → `200` `{ "success": true, "user": { "_id": "...", "email": "ali@example.com" } }`

**POST /api/shipments** (`codAmount` only for COD)
```json
{
  "sender": { "name": "Ali", "phone": "03001112222", "city": "Karachi", "address": "Street 1" },
  "receiver": { "name": "Sara", "phone": "03003334444", "city": "Lahore", "address": "Street 9" },
  "packageDetails": { "category": "Documents", "weightKg": 2.5, "deliveryType": "Express" },
  "paymentMethod": "COD",
  "codAmount": 1500
}
```
`201` `{ "success": true, "shipment": { "trackingId": "TRK-482910", "price": 650, "status": "Pending", "codStatus": "Pending", "history": [{ "status": "Pending", "note": "Booking confirmed" }] } }`

**GET /api/shipments/track/TRK-482910** → `200`
```json
{ "success": true, "tracking": { "trackingId": "TRK-482910", "status": "Pending", "from": "Karachi", "to": "Lahore", "deliveryType": "Express", "timeline": [{ "status": "Pending", "note": "Booking confirmed", "timestamp": "..." }] } }
```

**GET /api/shipments/my-shipments** → `200` `{ "success": true, "count": 1, "shipments": [ ... ] }`

**PATCH /api/shipments/:id/cancel** → `200` `{ "success": true, "shipment": { "status": "Cancelled" } }`

**GET /api/shipments/:id/otp** → `200` `{ "success": true, "trackingId": "TRK-482910", "otp": "4821" }`

**GET /api/admin/stats** → `200`
```json
{ "success": true, "stats": { "total": 2, "pending": 0, "pickedUp": 0, "inTransit": 0, "outForDelivery": 0, "delivered": 1, "cancelled": 1, "revenue": 650, "codToSettle": 1500, "codSettled": 0 } }
```

**GET /api/admin/shipments?search=lahore&limit=10** → `200` `{ "success": true, "page": 1, "limit": 10, "total": 1, "totalPages": 1, "shipments": [ ... ] }`

**PATCH /api/admin/shipments/:id/status** (`otp` only for Delivered)
```json
{ "status": "Delivered", "note": "Received by Sara", "otp": "4821" }
```
`200` `{ "success": true, "shipment": { "status": "Delivered", "codStatus": "Collected" } }`

**PATCH /api/admin/shipments/:id/assign-rider** `{ "riderId": "..." }` → `200` `{ "success": true, "shipment": { "rider": "..." } }`

**PATCH /api/admin/shipments/:id/settle-cod** → `200` `{ "success": true, "shipment": { "codStatus": "Settled" } }`

**DELETE /api/admin/shipments/:id** → `200` `{ "success": true, "message": "Shipment deleted" }`

**POST /api/admin/riders** `{ "name": "Bilal", "phone": "03110000000", "city": "Lahore" }` → `201` `{ "success": true, "rider": { "_id": "..." } }`

**GET /api/admin/riders** → `200` `{ "success": true, "count": 1, "riders": [ ... ] }`

**Error format**
```json
{ "success": false, "message": "Invalid email or password" }
```

## Postman
Import `postman/SwiftRoute.postman_collection.json`, set `baseUrl`, run `npm run seed`, then run the folders in order. Tokens and IDs are saved automatically.

## Industry notes
Courier companies such as TCS and DHL move parcels through pickup, hubs and last-mile delivery, with proof of delivery and, for COD, later settlement to the seller. This API models that flow in a simplified form; hub-level scanning and pickup scheduling are possible next steps.
