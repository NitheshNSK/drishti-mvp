import { Router, Response } from 'express';
import { authenticateAdmin } from '../middleware/auth';
import ChipPackage from '../models/ChipPackage';
import { IApiResponse } from '../types';

const router = Router();

/**
 * @route GET /api/admin/chip-packages
 * @desc Get all active chip packages
 * @access Private (Admin)
 */
router.get('/', authenticateAdmin, async (req, res: Response<IApiResponse>) => {
  try {
    const packages = await ChipPackage.find({ isActive: true }).sort({ displayOrder: 1 });
    res.status(200).json({
      success: true,
      data: packages,
      message: 'Chip packages retrieved successfully'
    });
  } catch (error) {
    console.error('Get chip packages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching chip packages'
    });
  }
});

/**
 * @route POST /api/admin/chip-packages
 * @desc Create a new chip package
 * @access Private (Admin)
 */
router.post('/', authenticateAdmin, async (req, res: Response<IApiResponse>) => {
  try {
    const { packageId, name, description, tokenCost, chipReward, bonusChips, totalChips, discount, category, isActive, 
            isPopular, isBestValue, levelRequirement, purchaseLimit, validFrom, validUntil, displayOrder, icon, tags, createdBy } = req.body;
    
    // Check if packageId already exists
    const existingPackage = await ChipPackage.findOne({ packageId });
    if (existingPackage) {
      return res.status(400).json({
        success: false,
        message: 'Package ID already exists'
      });
    }

    const chipPackage = await ChipPackage.create({
      packageId,
      name,
      description,
      tokenCost,
      chipReward,
      bonusChips,
      totalChips,
      discount,
      category,
      isActive,
      isPopular,
      isBestValue,
      levelRequirement,
      purchaseLimit,
      validFrom,
      validUntil,
      displayOrder,
      icon,
      tags,
      createdBy
    });
    res.status(201).json({
      success: true,
      data: chipPackage,
      message: 'Chip package created successfully'
    });
  } catch (error) {
    console.error('Create chip package error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating chip package'
    });
  }
});

/**
 * @route PUT /api/admin/chip-packages/:packageId
 * @desc Update a chip package
 * @access Private (Admin)
 */
router.put('/:packageId', authenticateAdmin, async (req, res: Response<IApiResponse>) => {
  try {
    const { packageId } = req.params;
    const { name, description, tokenCost, chipReward, bonusChips, totalChips, discount, category, isActive, 
            isPopular, isBestValue, levelRequirement, purchaseLimit, validFrom, validUntil, displayOrder, icon, tags, lastModifiedBy } = req.body;

    const updatedPackage = await ChipPackage.findOneAndUpdate(
      { packageId },
      {
        name,
        description,
        tokenCost,
        chipReward,
        bonusChips,
        totalChips,
        discount,
        category,
        isActive,
        isPopular,
        isBestValue,
        levelRequirement,
        purchaseLimit,
        validFrom,
        validUntil,
        displayOrder,
        icon,
        tags,
        lastModifiedBy
      },
      { new: true }
    );
    
    if (!updatedPackage) {
      return res.status(404).json({
        success: false,
        message: 'Chip package not found'
      });
    }

    res.status(200).json({
      success: true,
      data: updatedPackage,
      message: 'Chip package updated successfully'
    });
  } catch (error) {
    console.error('Update chip package error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating chip package'
    });
  }
});

/**
 * @route DELETE /api/admin/chip-packages/:packageId
 * @desc Delete a chip package
 * @access Private (Admin)
 */
router.delete('/:packageId', authenticateAdmin, async (req, res: Response<IApiResponse>) => {
  try {
    const { packageId } = req.params;
    const deletedPackage = await ChipPackage.findOneAndUpdate(
      { packageId },
      { isActive: false },  // Soft delete
      { new: true }
    );

    if (!deletedPackage) {
      return res.status(404).json({
        success: false,
        message: 'Chip package not found'
      });
    }

    res.status(200).json({
      success: true,
      data: deletedPackage,
      message: 'Chip package deleted successfully'
    });
  } catch (error) {
    console.error('Delete chip package error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting chip package'
    });
  }
});

export default router;
