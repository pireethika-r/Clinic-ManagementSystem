const Medication = require('../models/Medication');

// Get all medications with optional filtering
exports.getMedications = async (req, res) => {
  try {
    const query = {};
    
    // Filter by category if provided
    if (req.query.category) {
      query.category = req.query.category;
    }
    
    // Filter by search term (name or genericName)
    if (req.query.search) {
      query.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { genericName: { $regex: req.query.search, $options: 'i' } },
        { category: { $regex: req.query.search, $options: 'i' } }
      ];
    }
    
    // Filter by expiring soon (within 30 days)
    if (req.query.expiringSoon === 'true') {
      const thirtyDaysFromNow = new Date();
      thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
      
      query.expiryDate = {
        $gte: new Date(),
        $lte: thirtyDaysFromNow
      };
    }
    
    // Filter by low stock
    if (req.query.lowStock === 'true') {
      // Using aggregation to compare quantity with reorderLevel
      const medications = await Medication.aggregate([
        {
          $match: {
            $expr: { $lte: ["$quantity", "$reorderLevel"] }
          }
        },
        { $sort: { name: 1 } }
      ]);
      return res.json(medications);
    }
    
    const medications = await Medication.find(query).sort({ name: 1 });
    res.json(medications);
  } catch (err) {
    console.error('Error fetching medications:', err);
    res.status(500).json({ message: 'Server error while fetching medications' });
  }
};

// Get medication by ID
exports.getMedicationById = async (req, res) => {
  try {
    const medication = await Medication.findById(req.params.id);
    
    if (!medication) {
      return res.status(404).json({ message: 'Medication not found' });
    }
    
    res.json(medication);
  } catch (err) {
    console.error('Error fetching medication:', err);
    res.status(500).json({ message: 'Server error while fetching medication' });
  }
};

// Create new medication
exports.createMedication = async (req, res) => {
  try {
    // Check for required fields
    const { name, category, form, quantity, price, expiryDate } = req.body;
    
    if (!name || !category || !form || quantity === undefined || price === undefined || !expiryDate) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    
    // Check if medication with same name and form already exists
    const existingMed = await Medication.findOne({ name, form });
    if (existingMed) {
      return res.status(400).json({ 
        message: 'A medication with this name and form already exists' 
      });
    }
    
    const medication = new Medication({
      ...req.body
    });
    
    await medication.save();
    res.status(201).json(medication);
  } catch (err) {
    console.error('Error creating medication:', err);
    res.status(500).json({ message: 'Server error while creating medication' });
  }
};

// Update medication
exports.updateMedication = async (req, res) => {
  try {
    const medication = await Medication.findById(req.params.id);
    
    if (!medication) {
      return res.status(404).json({ message: 'Medication not found' });
    }
    
    // Check if updating to a name/form that already exists (excluding this one)
    if (req.body.name && req.body.form) {
      const existingMed = await Medication.findOne({ 
        name: req.body.name, 
        form: req.body.form,
        _id: { $ne: req.params.id }
      });
      
      if (existingMed) {
        return res.status(400).json({ 
          message: 'A medication with this name and form already exists' 
        });
      }
    }
    
    // Update fields
    const allowedFields = [
      'name', 'genericName', 'category', 'dosage', 'form', 'quantity',
      'batchNumber', 'expiryDate', 'manufacturer', 'description', 'price', 'reorderLevel'
    ];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        medication[field] = req.body[field];
      }
    });
    
    await medication.save();
    res.json(medication);
  } catch (err) {
    console.error('Error updating medication:', err);
    res.status(500).json({ message: 'Server error while updating medication' });
  }
};

// Delete medication
exports.deleteMedication = async (req, res) => {
  try {
    const medication = await Medication.findById(req.params.id);
    
    if (!medication) {
      return res.status(404).json({ message: 'Medication not found' });
    }
    
    await Medication.findByIdAndDelete(req.params.id);
    res.json({ message: 'Medication removed successfully' });
  } catch (err) {
    console.error('Error deleting medication:', err);
    res.status(500).json({ message: 'Server error while deleting medication' });
  }
};

// Update medication stock
exports.updateStock = async (req, res) => {
  try {
    const { quantity, operation } = req.body;
    
    if (quantity === undefined) {
      return res.status(400).json({ message: 'Quantity is required' });
    }
    
    if (!['add', 'subtract', 'set'].includes(operation)) {
      return res.status(400).json({ 
        message: 'Valid operation is required (add, subtract, or set)' 
      });
    }
    
    const medication = await Medication.findById(req.params.id);
    
    if (!medication) {
      return res.status(404).json({ message: 'Medication not found' });
    }
    
    const parsedQuantity = parseInt(quantity);
    if (isNaN(parsedQuantity) || parsedQuantity < 0) {
      return res.status(400).json({ message: 'Quantity must be a positive number' });
    }
    
    if (operation === 'add') {
      medication.quantity += parsedQuantity;
    } else if (operation === 'subtract') {
      if (medication.quantity < parsedQuantity) {
        return res.status(400).json({ message: 'Not enough stock available' });
      }
      medication.quantity -= parsedQuantity;
    } else { // operation === 'set'
      medication.quantity = parsedQuantity;
    }
    
    await medication.save();
    res.json(medication);
  } catch (err) {
    console.error('Error updating medication stock:', err);
    res.status(500).json({ message: 'Server error while updating stock' });
  }
};
