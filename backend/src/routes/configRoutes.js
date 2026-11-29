import { Router } from 'express';
import { Config } from '../models/Config.js';
import { getIsMongoConnected } from '../config/db.js';
import { fallbackStore } from '../services/fallbackStore.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      return res.json(fallbackStore.getConfig());
    }
    const config = await Config.findOne().lean();
    return res.json(config || { interesPredeterminado: 9.4 });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.put('/', async (req, res) => {
  try {
    if (!getIsMongoConnected()) {
      const updated = fallbackStore.updateConfig(req.body);
      return res.json(updated);
    }
    const updated = await Config.findOneAndUpdate({}, req.body, { upsert: true, new: true }).lean();
    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

export default router;
