import { Router } from 'express';
import Challenge from '../models/Challenge';
import { authenticateAdmin } from '../middleware/auth';

const router = Router();

/**
 * @route POST /api/admin/challenges
 * @desc Add a new challenge
 * @access Admin
 */
router.post('/', authenticateAdmin, async (req, res) => {
  try {
    const newChallenge = new Challenge(req.body);
    await newChallenge.save();
    res.status(201).json({ success: true, data: newChallenge, message: 'Challenge created successfully' });
  } catch (error) {
    console.error('Create challenge error:', error);
    res.status(500).json({ success: false, message: 'Server error creating challenge' });
  }
});

/**
 * @route PUT /api/admin/challenges/:id
 * @desc Update an existing challenge
 * @access Admin
 */
router.put('/:id', authenticateAdmin, async (req, res) => {
  try {
    const updatedChallenge = await Challenge.findByIdAndUpdate(req.params.id, req.body, { new: true });

    if (!updatedChallenge) {
      return res.status(404).json({ success: false, message: 'Challenge not found' });
    }

    res.status(200).json({ success: true, data: updatedChallenge, message: 'Challenge updated successfully' });
  } catch (error) {
    console.error('Update challenge error:', error);
    res.status(500).json({ success: false, message: 'Server error updating challenge' });
  }
});

/**
 * @route DELETE /api/admin/challenges/:id
 * @desc Deactivate a challenge
 * @access Admin
 */
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const deactivatedChallenge = await Challenge.findByIdAndUpdate(req.params.id, { status: 'expired' }, { new: true });

    if (!deactivatedChallenge) {
      return res.status(404).json({ success: false, message: 'Challenge not found' });
    }

    res.status(200).json({ success: true, data: deactivatedChallenge, message: 'Challenge deactivated successfully' });
  } catch (error) {
    console.error('Deactivate challenge error:', error);
    res.status(500).json({ success: false, message: 'Server error deactivating challenge' });
  }
});

export default router;
