# QR Vehicle Scanner Platform - Backend API (`QR_Backend`)

Backend service built with **Node.js, Express.js, and MongoDB (Mongoose)**.

---

## 🚀 Quick Start

### 1. Environment Variables (`.env`)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/qr_scanner_db
JWT_SECRET=supersecret_jwt_key_gadireksha_2026
ADMIN_PANEL_URL=http://localhost:5176
WEBSITE_URL=http://localhost:5175
```

### 2. Start the Server
```bash
cd QR_Backend
npm run dev
```
* Server URL: `http://localhost:5000`
* Health Check: `http://localhost:5000/api/health`

---

## 📋 Role API Documentation

Base URL: `http://localhost:5000/api/roles`

| Method | Endpoint | Description |
|---|---|---|
| **POST** | `/api/roles` | Create a new role (e.g. `Superadmin`, `Admin`, `Seller`) |
| **GET** | `/api/roles` | Get all roles |
| **GET** | `/api/roles/:id` | Get single role by ID |
| **PUT** | `/api/roles/:id` | Edit / update a role by ID |
| **DELETE** | `/api/roles/:id` | Delete a role by ID |

---

### Request & Response Examples:

#### 1. Create Role
* **POST** `http://localhost:5000/api/roles`
* **Headers**: `Content-Type: application/json`
* **Body**:
```json
{
  "name": "Superadmin",
  "description": "System Super Administrator with full platform access",
  "status": "active"
}
```
* **Response (201 Created)**:
```json
{
  "success": true,
  "message": "Role created successfully.",
  "data": {
    "_id": "67406a1b2c3d4e5f6a7b8c9d",
    "name": "Superadmin",
    "description": "System Super Administrator with full platform access",
    "status": "active",
    "createdAt": "2026-11-22T08:50:00.000Z",
    "updatedAt": "2026-11-22T08:50:00.000Z"
  }
}
```

#### 2. List All Roles
* **GET** `http://localhost:5000/api/roles`
* **Response (200 OK)**:
```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "_id": "67406a1b2c3d4e5f6a7b8c9d",
      "name": "Superadmin",
      "description": "System Super Administrator with full platform access",
      "status": "active"
    }
  ]
}
```

#### 3. Edit / Update Role
* **PUT** `http://localhost:5000/api/roles/67406a1b2c3d4e5f6a7b8c9d`
* **Body**:
```json
{
  "name": "Superadmin",
  "description": "Updated description",
  "status": "active"
}
```

#### 4. Delete Role
* **DELETE** `http://localhost:5000/api/roles/67406a1b2c3d4e5f6a7b8c9d`
