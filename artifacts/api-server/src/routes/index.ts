import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import contactsRouter from "./contacts.js";
import dealsRouter from "./deals.js";
import activitiesRouter from "./activities.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/contacts", contactsRouter);
router.use("/deals", dealsRouter);
router.use("/activities", activitiesRouter);

export default router;
