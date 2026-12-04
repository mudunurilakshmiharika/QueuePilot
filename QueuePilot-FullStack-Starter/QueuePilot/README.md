# QueuePilot — Multi-business Real-Time Queue & Appointment Platform

A portfolio-ready MERN starter for clinics, diagnostic centres, salons and service centres.

## Included
- Customer registration and login (JWT)
- Public multi-business directory and service catalogue
- Customer appointment booking and booking history
- Daily queue tokens
- Business admin dashboard (demo admin seeded)
- Call next / complete / skip queue actions
- Live Socket.IO queue refreshes
- Basic daily analytics
- Responsive React UI
- MongoDB/Mongoose, validation, security headers, rate limiting

> Portfolio MVP only. Do not store real patient records or sensitive health data. This is not a certified healthcare system.

## Requirements
- Node.js 20 LTS or newer
- npm
- MongoDB Atlas account (or local MongoDB)
- Git

## Run locally (Windows PowerShell)

### 1. Backend
Open terminal 1:
```powershell
cd QueuePilot\server
npm install
Copy-Item .env.example .env
```
Edit `server/.env` and add your MongoDB connection string and a long random JWT secret.

Seed a demo business, services and admin:
```powershell
npm run seed
```
Demo admin:
- Email: `admin@queuepilot.demo`
- Password: `QueuePilot@123`

Start backend:
```powershell
npm run dev
```
Health check: http://localhost:5000/api/health

### 2. Frontend
Open terminal 2:
```powershell
cd QueuePilot\client
npm install
Copy-Item .env.example .env
npm run dev
```
Open http://localhost:5173

Register a customer account. To test admin features, sign in with the demo admin above. Keep the admin page open, then sign in as a customer in another browser/incognito window and book an appointment. The admin can call the next token; connected screens refresh through Socket.IO.

## Environment variables

### server/.env
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://...
JWT_SECRET=use-a-long-random-secret
CLIENT_URL=http://localhost:5173
```

### client/.env
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Do not commit `.env` files. `.gitignore` excludes them.

## Deploy
1. Create a MongoDB Atlas database and allow network access only as appropriate for your host. Create a database user and copy the connection string.
2. Push this project to GitHub.
3. Deploy `server/` as a Node web service (for example, Render):
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`
4. Deploy `client/` to Vercel:
   - Root directory: `client`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variables:
     - `VITE_API_URL=https://YOUR-BACKEND-HOST/api`
     - `VITE_SOCKET_URL=https://YOUR-BACKEND-HOST`
5. Set backend `CLIENT_URL` to your exact Vercel origin, then redeploy backend.
6. Test register/login, booking, queue updates and browser refresh on the deployed site. Ensure the backend host supports persistent WebSocket connections for Socket.IO.

## GitHub
From the project root:
```powershell
git init
git add .
git commit -m "Build QueuePilot full-stack MVP"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/queuepilot.git
git push -u origin main
```

## Important next steps before production
- Change/remove demo credentials; never use them for a real business.
- Add email verification, password reset, refresh-token/session strategy and stronger account recovery.
- Implement atomic token allocation / transactions to avoid race conditions under concurrent bookings.
- Add robust authorization tests, API tests, monitoring, backups and audit logging.
- Validate business ownership for every admin operation.
- Review privacy, data retention and applicable laws before handling real customer or patient information.
- Socket.IO events are notifications; MongoDB remains the source of truth.
