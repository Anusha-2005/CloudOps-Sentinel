import { isIP } from 'node:net';
import mongoose from 'mongoose';

const hostnameLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

function percentage(defaultValue) {
  return { type: Number, min: 0, max: 100, default: defaultValue };
}

const serverSchema = new mongoose.Schema(
  {
    serverName: { type: String, required: true, trim: true },
    hostname: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 253,
      unique: true,
      validate: {
        validator: value => value.split('.').every(label => hostnameLabel.test(label)),
        message: 'Enter a valid hostname, such as web-01 or web-01.example.com.',
      },
    },
    ipAddress: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: value => isIP(value) !== 0,
        message: 'Enter a valid IPv4 or IPv6 address.',
      },
    },
    operatingSystem: { type: String, trim: true },
    environment: { type: String, enum: ['Development', 'Staging', 'Production'] },
    status: { type: String, enum: ['Healthy', 'Warning', 'Critical'] },

    cpuThreshold: percentage(80),
    memoryThreshold: percentage(85),
    diskThreshold: percentage(90),
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model('Server', serverSchema);
