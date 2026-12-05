import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // bcrypt hash
    phone: { type: String, trim: true, unique: true, sparse: true }, // 10-digit Indian mobile number
    address: { type: String, trim: true, maxlength: 200, default: '' },
    userType: { type: String, enum: ['deaf', 'nonspeaking', 'family'], default: 'deaf' },
    settings: {
      fontScale: { type: Number, default: 1, min: 0.8, max: 2 },
      highContrast: { type: Boolean, default: false },
      language: { type: String, default: 'en-US' },
      vibration: { type: Boolean, default: true },
      lowBandwidth: { type: Boolean, default: false },
      soundSensitivity: { type: Number, default: 0.5, min: 0, max: 1 },
      soundCooldown: { type: Number, default: 5, min: 1, max: 60 }
    },
    medical: {
      fullName: { type: String, default: '' },
      bloodGroup: { type: String, default: '' },
      allergies: { type: String, default: '' },
      conditions: { type: String, default: '' },
      medications: { type: String, default: '' },
      communicationNeeds: { type: String, default: 'I am Deaf / non-speaking. Please write or type to me.' },
      emergencyNote: { type: String, default: '' }
    },
    phraseUsage: [{ _id: false, text: String, count: { type: Number, default: 1 }, last: Date }]
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
