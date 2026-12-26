# QueueLess

A live clinic queue app. Patients book a token online and track the queue, so they don't have to sit in the waiting room.

## Features

**Patient**
- Register and log in
- Book a token and see how many people are ahead
- Live queue updates without refreshing
- Visit summary, star rating and downloadable visit slip
- Visit history

**Reception**
- Separate login, protected by a staff code at registration
- Call the next patient, mark no-shows and add walk-ins
- Charts for patient status, booking type and bookings by hour
- Today's average rating and CSV report

## Tech stack
- **Frontend:** React, Vite, CSS
- **Backend:** Node.js, Express, Socket.io
- **Database:** MongoDB with Mongoose
- **Security:** bcrypt password hashing, JWT, role-based access

## How it works
1. React sends a request to the Express API.
2. The server checks the user's JWT and role.
3. Data is saved in MongoDB.
4. Socket.io tells open screens to reload the queue.

## Run locally

Requires Node.js 20.6 or later and a MongoDB database.

```bash
git clone https://github.com/TanayThakare-sov/queueless.git
cd queueless
npm install
```

Create a `.env` file:

```
MONGO_URI=your_mongodb_connection_link
JWT_SECRET=a_long_random_string
RECEPTION_CODE=your_staff_code
```

Start the backend and frontend in separate terminals:

```bash
npm run server
npm run dev
```

Open http://localhost:5173

## Future improvements
- Multiple doctors and clinics
- SMS alerts when a patient's turn is near
- Estimated waiting time
- Automated tests
