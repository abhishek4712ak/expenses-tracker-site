import { getProfile, updateProfile } from "../controllers/profile.controller.js";
import express from "express";

const router = express.Router();

router.get("/", getProfile);

router.post("/", updateProfile);


export default router;
