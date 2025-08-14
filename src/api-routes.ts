// src/api-routes.ts
import { Router } from 'express';
import {
  getAllMonitorData, // This is now async
  updateMonitorDataAndRemote,
  AllMonitorsData,
} from './service.js';

const apiRouter = Router();

// Middleware to set common headers
apiRouter.use((req, res, next) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS",
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept",
  );
  next();
});

/**
 * @swagger
 * openapi: 3.0.0
 * info:
 *   title: Curling Club Monitor Service API
 *   version: 1.0.0
 *   description: API for managing curling sheet display monitors via SSH connections
 *   contact:
 *     name: Curling Club Monitor Service
 * servers:
 *   - url: http://localhost:3000
 *     description: Development server
 *   - url: https://api.curlingclub.com
 *     description: Production server
 * tags:
 *   - name: Monitors
 *     description: Monitor data management operations
 * components:
 *   schemas:
 *     TeamText:
 *       type: object
 *       properties:
 *         players:
 *           type: array
 *           items:
 *             type: string
 *           description: Array of player names
 *       required:
 *         - players
 *     SheetMonitorData:
 *       type: object
 *       properties:
 *         red:
 *           $ref: '#/components/schemas/TeamText'
 *         yellow:
 *           $ref: '#/components/schemas/TeamText'
 *         status:
 *           type: string
 *           enum: [online, error]
 *           description: Connection status of the monitor
 *         errorMessage:
 *           type: string
 *           description: Error message if status is 'error'
 *       required:
 *         - red
 *         - yellow
 *         - status
 *     AllMonitorsData:
 *       type: object
 *       additionalProperties:
 *         $ref: '#/components/schemas/SheetMonitorData'
 *       description: Object containing monitor data for all sheets (A, B, C, D)
 *     MonitorUpdateResponse:
 *       type: object
 *       properties:
 *         message:
 *           type: string
 *           description: Success or status message
 *         currentData:
 *           $ref: '#/components/schemas/AllMonitorsData'
 *         remoteUpdateStatus:
 *           type: array
 *           items:
 *             type: string
 *           description: Status of remote updates ('fulfilled' or 'rejected')
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         error:
 *           type: string
 *           description: Error message
 */

/**
 * @swagger
 * /api/monitors:
 *   get:
 *     summary: Get all monitor data
 *     description: Retrieves the current text data for all monitors (A, B, C, D) including connection status
 *     tags:
 *       - Monitors
 *     responses:
 *       200:
 *         description: Successfully retrieved monitor data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AllMonitorsData'
 *             example:
 *               A:
 *                 red:
 *                   players: ["Player 1", "Player 2"]
 *                 yellow:
 *                   players: ["Player 3", "Player 4"]
 *                 status: "online"
 *               B:
 *                 red:
 *                   players: ["Player 5", "Player 6"]
 *                 yellow:
 *                   players: ["Player 7", "Player 8"]
 *                 status: "error"
 *                 errorMessage: "SSH connection timeout"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
apiRouter.get('/monitors', async (req, res) => {
  try {
    const data = await getAllMonitorData();
    res.status(200).json(data);
  } catch (error) {
    console.error('Error fetching monitor data:', error);
    res.status(500).json({ error: 'Failed to retrieve monitor data' });
  }
});

/**
 * @swagger
 * /api/monitors:
 *   post:
 *     summary: Update monitor data
 *     description: Updates the text data for specified monitors and pushes changes to remote displays
 *     tags:
 *       - Monitors
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties:
 *               $ref: '#/components/schemas/SheetMonitorData'
 *           example:
 *             A:
 *               red:
 *                 players: ["New Player 1", "New Player 2"]
 *               yellow:
 *                 players: ["New Player 3", "New Player 4"]
 *             B:
 *               red:
 *                 players: ["Updated Player 5", "Updated Player 6"]
 *     responses:
 *       200:
 *         description: Monitor data updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MonitorUpdateResponse'
 *             example:
 *               message: "Monitor data updated successfully"
 *               currentData:
 *                 A:
 *                   red:
 *                     players: ["New Player 1", "New Player 2"]
 *                   yellow:
 *                     players: ["New Player 3", "New Player 4"]
 *                   status: "online"
 *               remoteUpdateStatus: ["fulfilled", "fulfilled"]
 *       400:
 *         description: Invalid request body
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
apiRouter.post('/monitors', async (req, res) => {
  const updates: Partial<AllMonitorsData> = req.body;

  if (!updates || typeof updates !== 'object') {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  try {
    const { currentData, remoteUpdateStatus } =
      await updateMonitorDataAndRemote(updates);

    if (remoteUpdateStatus.length > 0) {
      res.status(200).json({
        message: 'Monitor data updated successfully',
        currentData: currentData,
        remoteUpdateStatus: remoteUpdateStatus.map((r) => r.status),
      });
    } else {
      res.status(200).json({
        message: 'No changes applied or no valid updates provided',
        currentData: currentData,
      });
    }
  } catch (error) {
    console.error('Error processing monitor update request:', error);
    res.status(500).json({
      error: 'Failed to update monitor data due to internal server error',
    });
  }
});

export { apiRouter };