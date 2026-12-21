
import { Router } from 'express';
import Appointment from '../models/Appointment.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { todayLocal } from '../utils/date.js';
import { sendPushToUser } from '../utils/push.js';

const router = Router();

// Get today's active queue for a business
router.get('/:businessId', async (req, res, next) => {
  try {
    const date = req.query.date || todayLocal();

    const appointments = await Appointment.find({
      business: req.params.businessId,
      appointmentDate: date,
      status: { $in: ['waiting', 'called', 'serving'] }
    })
      .populate('service', 'name durationMinutes')
      .sort({ tokenNumber: 1 })
      .select('tokenNumber status estimatedWaitMinutes service');

    res.json({ appointments });
  } catch (e) {
    next(e);
  }
});

// Emit real-time events and send push notification
async function emitCalled(req, appointment) {
  const businessId = String(appointment.business);

  req.io?.to(`business:${businessId}`).emit('queue-updated', {
    businessId,
    reason: 'status-changed'
  });

  req.io?.to(`user:${appointment.customer}`).emit('appointment-updated', {
    appointmentId: appointment._id,
    status: 'called'
  });

  try {
    await sendPushToUser(appointment.customer, {
      title: 'Your turn is here!',
      body: `Your queue number #${appointment.tokenNumber} has been called. Please proceed to the counter.`,
      url: '/dashboard',
      tag: `queuepilot-${appointment._id}`
    });
  } catch (error) {
    console.error('Push notification error:', error.message);
  }
}

// Update appointment status
router.patch(
  '/manage/:id',
  protect,
  allowRoles('business_admin', 'super_admin'),
  async (req, res, next) => {
    try {
      const allowed = ['called', 'serving', 'completed', 'skipped'];
      const status = req.body.status;

      if (!allowed.includes(status)) {
        return res.status(400).json({ message: 'Invalid status.' });
      }

      const appointment = await Appointment.findById(req.params.id);

      if (!appointment) {
        return res.status(404).json({ message: 'Appointment not found.' });
      }

      if (
        req.user.role === 'business_admin' &&
        String(req.user.business?._id || req.user.business) !== String(appointment.business)
      ) {
        return res.status(403).json({
          message: 'This is not your business.'
        });
      }

      appointment.status = status;
      await appointment.save();

      const businessId = String(appointment.business);

      if (status === 'called') {
        await emitCalled(req, appointment);
      } else {
        req.io?.to(`business:${businessId}`).emit('queue-updated', {
          businessId,
          reason: 'status-changed'
        });

        req.io?.to(`user:${appointment.customer}`).emit('appointment-updated', {
          appointmentId: appointment._id,
          status
        });
      }

      res.json({ appointment });
    } catch (e) {
      next(e);
    }
  }
);

// Call next waiting customer
router.post(
  '/:businessId/next',
  protect,
  allowRoles('business_admin', 'super_admin'),
  async (req, res, next) => {
    try {
      if (
        req.user.role === 'business_admin' &&
        String(req.user.business?._id || req.user.business) !== req.params.businessId
      ) {
        return res.status(403).json({
          message: 'This is not your business.'
        });
      }

      const appointment = await Appointment.findOne({
        business: req.params.businessId,
        appointmentDate: todayLocal(),
        status: 'waiting'
      }).sort({ tokenNumber: 1 });

      if (!appointment) {
        return res.status(404).json({
          message: 'No waiting customers.'
        });
      }

      appointment.status = 'called';
      await appointment.save();

      await emitCalled(req, appointment);

      res.json({ appointment });
    } catch (e) {
      next(e);
    }
  }
);

export default router;
