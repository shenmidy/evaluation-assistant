const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const { getDb } = require('../db');

// Configure multer for file uploads
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 .xlsx 或 .xls 格式文件'));
    }
  },
  limits: { fileSize: 1024 * 1024 } // 1MB
});

// Upload and parse Excel
router.post('/excel', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: '请上传 Excel 文件' });
  }

  try {
    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return res.status(400).json({ success: false, message: 'Excel 文件为空' });
    }

    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    if (data.length < 2) {
      return res.status(400).json({ success: false, message: 'Excel 格式不正确，请使用系统模板' });
    }

    // First row: header row, first cell is "候选对象" or similar, rest are criteria names
    const headerRow = data[0];
    const criteria = headerRow.slice(1).filter(h => h != null);
    if (criteria.length === 0) {
      return res.status(400).json({ success: false, message: 'Excel 格式不正确，请使用系统模板' });
    }

    // Remaining rows: first cell is alternative name, rest are values
    const alternatives = [];
    const matrix = [];
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0 || !row[0]) continue;
      alternatives.push(String(row[0]).trim());
      const values = [];
      for (let j = 1; j <= criteria.length; j++) {
        const val = Number(row[j]);
        if (isNaN(val)) {
          return res.status(400).json({
            success: false,
            message: `第${i + 1}行第${j + 1}列数据不是数字: "${row[j]}"`
          });
        }
        values.push(val);
      }
      matrix.push(values);
    }

    if (alternatives.length < 2) {
      return res.status(400).json({ success: false, message: 'Excel 数据至少需要 2 个候选对象' });
    }

    res.json({
      success: true,
      message: 'Excel 解析成功',
      data: {
        alternatives,
        criteria,
        matrix
      }
    });
  } catch (err) {
    if (err.message && err.message.includes('仅支持')) {
      return res.status(400).json({ success: false, message: err.message });
    }
    res.status(400).json({ success: false, message: 'Excel 格式不正确，请使用系统模板' });
  } finally {
    // Clean up uploaded file
    if (req.file && req.file.path) {
      fs.unlink(req.file.path, () => {});
    }
  }
});

// Save Excel parsed project data
router.post('/save', (req, res) => {
  const { project: projectData, alternatives, criteria, matrix } = req.body;

  if (!projectData || !projectData.name) {
    return res.status(400).json({ success: false, message: '项目名称不能为空' });
  }
  if (!Array.isArray(alternatives) || alternatives.length < 2) {
    return res.status(400).json({ success: false, message: '请至少添加 2 个候选对象' });
  }
  if (!Array.isArray(criteria) || criteria.length < 2) {
    return res.status(400).json({ success: false, message: '请至少添加 2 个评价指标' });
  }
  if (!Array.isArray(matrix) || matrix.length !== alternatives.length) {
    return res.status(400).json({ success: false, message: '数据矩阵与候选对象数量不匹配' });
  }

  for (const c of criteria) {
    if (!c.name || !c.name.trim()) {
      return res.status(400).json({ success: false, message: '指标名称不能为空' });
    }
    if (!['benefit', 'cost'].includes(c.type)) {
      return res.status(400).json({ success: false, message: '指标类型必须为 benefit 或 cost' });
    }
  }

  const db = getDb();

  const saveAll = db.transaction(() => {
    // Create project
    const proj = db.prepare(
      'INSERT INTO projects (name, description, scene, preference_ratio) VALUES (?, ?, ?, ?)'
    ).run(
      projectData.name.trim(),
      projectData.description || '',
      projectData.scene || '',
      projectData.preference_ratio ?? 0.5
    );
    const projectId = proj.lastInsertRowid;

    // Insert alternatives
    const insertAlt = db.prepare('INSERT INTO alternatives (project_id, name) VALUES (?, ?)');
    const altIds = [];
    for (const name of alternatives) {
      const r = insertAlt.run(projectId, name.trim());
      altIds.push(r.lastInsertRowid);
    }

    // Insert criteria
    const insertCrit = db.prepare(
      'INSERT INTO criteria (project_id, name, type, user_weight) VALUES (?, ?, ?, ?)'
    );
    const critIds = [];
    for (const c of criteria) {
      const r = insertCrit.run(projectId, c.name.trim(), c.type, c.user_weight ?? 1);
      critIds.push(r.lastInsertRowid);
    }

    // Insert values
    const insertVal = db.prepare(
      'INSERT INTO values_data (project_id, alternative_id, criterion_id, value) VALUES (?, ?, ?, ?)'
    );
    for (let i = 0; i < matrix.length; i++) {
      for (let j = 0; j < matrix[i].length; j++) {
        insertVal.run(projectId, Number(altIds[i]), Number(critIds[j]), Number(matrix[i][j]));
      }
    }

    return projectId;
  });

  const projectId = saveAll();
  res.status(201).json({ success: true, message: 'Excel 项目数据保存成功', data: { project_id: Number(projectId) } });
});

module.exports = router;
