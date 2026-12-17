# TraceFlow — Local Setup Guide

## Prerequisites
- Node.js v20+ (tested on v24.13.0)
- npm v10+
- MongoDB Atlas cluster or local MongoDB instance

## 1. Backend Setup
```bash
cd server
cp .env.example .env
```
Edit `server/.env`:
- `MONGODB_URI`: Your MongoDB connection string
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: 64-char random hex strings
- `CLIENT_URL`: `http://localhost:5173`

Install & run:
```bash
npm install
npm run dev
```

## 2. Frontend Setup
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

## 3. Running Automated Tests
The backend integration suite uses `mongodb-memory-server` so no external database is required:
```bash
cd server
npm test
```
