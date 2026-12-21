import { 
    createStandardsAttempt, 
    completeStandardsAttempt,
    deleteLatestStandardsAttempt, 
    getStandards, 
    getStandardsAttempts,
    saveStandardAttempt,
    addStandardsHistory,
    updateStandardsHistory,
    deleteStandardsHistory,
    createStandard,
    updateStandard,
    deleteStandard,
  } from "../controllers/standards.controller.js";
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";

export const standardsRouter = Router();

standardsRouter.use(requireAuth);
standardsRouter.get('/', getStandards);
standardsRouter.get('/attempts', getStandardsAttempts);
standardsRouter.post('/attempts', createStandardsAttempt);
standardsRouter.put(
  '/attempts/:attemptId',
  saveStandardAttempt,
);
standardsRouter.put('/attempts/:attemptId/complete', completeStandardsAttempt);
// История: прошлые сдачи, внесённые задним числом. Их можно править и удалять в любой момент.
standardsRouter.post('/history', addStandardsHistory);
standardsRouter.put('/history/:attemptId', updateStandardsHistory);
standardsRouter.delete('/history/:attemptId', deleteStandardsHistory);

standardsRouter.delete('/delete-last-attempt', deleteLatestStandardsAttempt);

// Личные нормативы. Объявлены последними: DELETE /:standardId иначе перехватил бы /delete-last-attempt.
standardsRouter.post('/', createStandard);
standardsRouter.put('/:standardId', updateStandard);
standardsRouter.delete('/:standardId', deleteStandard);
