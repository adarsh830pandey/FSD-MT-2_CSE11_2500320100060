# Hotel Room Management API

A REST API built with Node.js, Express, MongoDB, and Mongoose for hotel rooms, customers, and bookings.

## Run the application

1. Install Node.js 20.19 or newer and start a local MongoDB server, or prepare a MongoDB connection string.
2. From this project directory, install dependencies:

   ```powershell
   npm install
   ```

3. Configure `.env` with `PORT` and `MONGO_URI`. The included local example connects to the `hotel_management` database. For MongoDB Atlas, use your own connection string and keep credentials private.
4. Start the server:

   ```powershell
   npm run dev
   ```

   For normal use, run `npm start`. The API listens on port `5000` by default.
5. In Postman, set `baseUrl` to `http://localhost:5000`. Send JSON requests with the `Content-Type: application/json` header.

The database connection is established before the HTTP server starts. No sample records are inserted automatically.

## File guide

| File/folder | Purpose |
| --- | --- |
| `server.js` | Configures Express, mounts routes and middleware, connects MongoDB, and starts the server. |
| `config/db.js` | Connects Mongoose to the `hotel_management` database using `MONGO_URI`. |
| `models/Room.js` | Room schema, field validation, and unique room number. |
| `models/Customer.js` | Customer schema, email/phone validation, and unique email. |
| `models/Booking.js` | Booking references, validation, and the room/date lookup index. |
| `controllers/` | CRUD handlers and booking rules. |
| `routes/` | Maps REST endpoints to controller handlers. |
| `middleware/errorMiddleware.js` | Handles not-found routes and formats API errors consistently. |
| `utils/asyncHandler.js` | Forwards rejected async controller operations to error middleware. |
| `utils/httpError.js` | Creates errors with HTTP status codes. |
| `utils/roomStatus.js` | Updates room status based on its current confirmed bookings. |
| `.env` / `.env.example` | Local settings and a safe configuration template. `.env` is ignored by Git. |
| `.gitignore` | Excludes dependencies, local environment settings, and npm logs. |
| `package.json` | Dependencies and start scripts. |

## API endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/rooms` | Create a room |
| `GET` | `/api/rooms` | List rooms |
| `GET` | `/api/rooms/:id` | Retrieve a room |
| `PUT` | `/api/rooms/:id` | Update room fields |
| `DELETE` | `/api/rooms/:id` | Delete a room (conflicts if booking records reference it) |
| `POST` | `/api/customers` | Create a customer |
| `GET` | `/api/customers` | List customers |
| `GET` | `/api/customers/:id` | Retrieve a customer |
| `PUT` | `/api/customers/:id` | Update customer fields |
| `DELETE` | `/api/customers/:id` | Delete a customer (conflicts if booking records reference them) |
| `POST` | `/api/bookings` | Create a booking |
| `GET` | `/api/bookings` | List bookings |
| `GET` | `/api/bookings/:id` | Retrieve a booking |
| `PUT` | `/api/bookings/:id` | Update booking fields or cancel it |
| `DELETE` | `/api/bookings/:id` | Delete a booking |

Successful requests return `{"success":true,"message":"...","data":...}`. Errors return `{"success":false,"message":"..."}` and validation errors may include a `details` array. Invalid input uses `400`, missing records `404`, duplicate values and booking/reference conflicts `409`.

## Postman examples

Create records in this order: room, customer, then booking. Copy the returned room and customer `_id` values into the booking request. Use future dates as needed.

### Create a room

`POST {{baseUrl}}/api/rooms`

```json
{
  "roomNumber": "101",
  "roomType": "Deluxe",
  "pricePerNight": 150,
  "capacity": 2,
  "amenities": ["Wi-Fi", "TV"]
}
```

Expected: `201 Created`, with a `data` room containing `"status":"Available"`.

### Get all rooms

`GET {{baseUrl}}/api/rooms`

Expected: `200 OK`, with an array of room documents in `data`.

### Update a room

`PUT {{baseUrl}}/api/rooms/{{roomId}}`

```json
{
  "pricePerNight": 175,
  "amenities": ["Wi-Fi", "TV", "Mini-bar"]
}
```

Expected: `200 OK`, with the updated room in `data`.

### Delete a room

`DELETE {{baseUrl}}/api/rooms/{{roomId}}`

Expected: `200 OK`, with `data.id`. A room referenced by any booking cannot be deleted (`409 Conflict`).

### Create a customer

`POST {{baseUrl}}/api/customers`

```json
{
  "name": "Jordan Lee",
  "email": "jordan@example.com",
  "phone": "+1 555 010 1234",
  "address": "10 Main Street"
}
```

Expected: `201 Created`, with a customer document and generated `_id` in `data`.

### Create a booking

`POST {{baseUrl}}/api/bookings`

```json
{
  "customer": "{{customerId}}",
  "room": "{{roomId}}",
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-13",
  "numberOfGuests": 2
}
```

Expected: `201 Created`, with populated customer and room references, `"bookingStatus":"Confirmed"`, and calculated `totalPrice` (`3 × pricePerNight` for these dates). Overlapping confirmed bookings, maintenance rooms, and guest counts above room capacity are rejected.

### Get all bookings

`GET {{baseUrl}}/api/bookings`

Expected: `200 OK`, with bookings and populated room/customer details in `data`.

### Cancel a booking

`PUT {{baseUrl}}/api/bookings/{{bookingId}}`

```json
{
  "bookingStatus": "Cancelled"
}
```

Expected: `200 OK`, with `"bookingStatus":"Cancelled"`. A cancelled booking no longer blocks those dates.

Room `status` is `Booked` only while a confirmed booking is active now; future bookings are checked by their dates and do not mark the room currently booked. Set `status` to `Maintenance` to prevent new confirmed bookings; `Booked` is managed by the API.
