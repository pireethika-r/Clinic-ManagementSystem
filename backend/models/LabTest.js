const mongoose = require('mongoose');

const labTestSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  testType: {
    type: String,
    required: true
  },
  requestDate: {
    type: Date,
    default: Date.now
  },
  scheduledDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['requested', 'scheduled', 'sample-collected', 'in-progress', 'completed', 'cancelled'],
    default: 'requested'
  },
  results: {
    summary: {
      type: String
    },
    parameters: [{
      name: String,
      value: String,
      unit: String,
      referenceRange: String,
      status: {
        type: String,
        enum: ['normal', 'abnormal', 'critical'],
        default: 'normal'
      }
    }],
    // Vital signs and medical test results
    vitalSigns: {
      bloodGroup: {
        type: String,
        enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
        validate: {
          validator: function(v) {
            return !v || ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].includes(v);
          },
          message: 'Invalid blood group'
        }
      },
      hemoglobinPercentage: {
        type: Number,
        min: 0,
        max: 100
      },
      hemoglobinLevel: {
        type: String,
        enum: ['High', 'Normal', 'Medium', 'Low'],
        validate: {
          validator: function(v) {
            return !v || ['High', 'Normal', 'Medium', 'Low'].includes(v);
          },
          message: 'Invalid hemoglobin level'
        }
      },
      sugarLevel: {
        type: Number,
        min: 0
      },
      bloodPressure: {
        systolic: {
          type: Number,
          min: 0
        },
        diastolic: {
          type: Number,
          min: 0
        }
      },
      heartRate: {
        beatsPerMinute: {
          type: Number,
          min: 0
        },
        level: {
          type: String,
          enum: ['High', 'Normal', 'Low'],
          validate: {
            validator: function(v) {
              return !v || ['High', 'Normal', 'Low'].includes(v);
            },
            message: 'Invalid heart rate level'
          }
        }
      }
    },
    interpretation: {
      type: String
    },
    recommendations: {
      type: String
    }
  },
  reportFile: {
    type: String
  },
  completedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  completedDate: {
    type: Date
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  labManager: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: {
    type: String
  },
  urgency: {
    type: String,
    enum: ['routine', 'urgent', 'emergency'],
    default: 'routine'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('LabTest', labTestSchema);
