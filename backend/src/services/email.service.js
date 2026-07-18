const axios = require('axios');

const EMAIL_API = 'http://mc.agromationindia.com/api/send-email';

// comman schedule email
async function sendScheduleToggleEmail(toEmail, userName, groupName, scheduleName, enabled) {
  if (!toEmail) {
    console.warn('[Email] Skipped: recipient email missing');
    return;
  }

  const status = enabled ? 'ENABLED' : 'DISABLED';

  const payload = {
    emails: toEmail,
    subject: `Schedule Update: ${groupName} ${status}`,
    content: `
Hello ${userName},
 
This is to inform you that the scheduling configuration has been updated.

Details:
- User: ${userName}
- Group: ${groupName}
- Schedule: ${scheduleName}
- Status: ${status}
- Time: ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })}
 
Regards,
Agro PHMC Team
`
  };

  try {
    const res = await axios.post(EMAIL_API, payload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('[Email] Schedule email sent successfully');
    return res.data;
  } catch (error) {
    console.error('[Email] Schedule email failed:', error.message);
    throw error;
  }
}

// online/offline staus alert email
async function sendDeviceStatusEmail(toEmail, userName, deviceName, hwid, status, time) {
  if (!toEmail) {
    console.warn('[Email] Skipped: recipient email missing');
    return;
  }

  const statusUpper = status.toUpperCase();

  const payload = {
    emails: toEmail,
    subject: `Device Alert: ${deviceName} is ${statusUpper}`,
    content: `
Hello ${userName},

Device status update detected:

Device: ${deviceName}
HWID: ${hwid}
Status: ${statusUpper}
Time: ${time}
 
Please check your dashboard for details.

Regards,
Agro PHMC Team
`
  };

  try {
    const res = await axios.post(EMAIL_API, payload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('[Email] Device email sent successfully');
    return res.data;
  } catch (error) {
    console.error('[Email] Device email failed:', error.message); 
    throw error;
  }
}



async function sendDeviceFaultEmail(toEmail, userName, deviceName, hwid, faultCause, slotTimeRange, time) {
  if (!toEmail) {
    console.warn('[Email] Skipped: recipient email missing');
    return;
  }
  const payload = {
    emails: toEmail,
    subject: `Device Alert: ${deviceName} Slot Aborted due to Fault`,
    content: `
Hello ${userName},
A scheduled irrigation slot has been aborted on device "${deviceName}" due to a critical current fault.
Details:
- Device: ${deviceName}
- HWID: ${hwid}
- Scheduled Slot: ${slotTimeRange || 'N/A'}
- Fault Cause: ${faultCause}
- Time: ${time}
 
Please inspect the device and check your dashboard for details. 
Regards,
Agro PHMC Team
`
  };
  try {
    const res = await axios.post(EMAIL_API, payload, {
      headers: {
        'Content-Type': 'application/json'
      }
    });
    console.log('[Email] Device fault email sent successfully');
    return res.data;
  } catch (error) {
    console.error('[Email] Device fault email failed:', error.message);
    throw error;
  }
}

module.exports = {
  sendScheduleToggleEmail,
  sendDeviceStatusEmail,
  sendDeviceFaultEmail
};