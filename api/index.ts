import { createApp } from "../backend/src/app";

/**
 * Vercel Serverless Function entry point.
 * Vercel's Node.js runtime treats Express apps as request handlers directly.
 * No app.listen() — Vercel manages the HTTP layer.
 */
export default createApp();
