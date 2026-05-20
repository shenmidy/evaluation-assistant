const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Save values data
router.post('/projects/:projectId/values', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { values } = req.body;
  if (!Array.isArray(values) || values.length === 0) {
    return res.status(400).json({ success: false, message: '原始数据不能为空' });
  }

  for (const v of values) {
    if (v.value == null || isNaN(Number(v.value))) {
      return res.status(400).json({ success: false, message: '原始数据必须为数字' });
    }
  }

  // Delete old values first
  db.prepare('DELETE FROM values_data WHERE project_id = ?').run(project.id);

  const insert = db.prepare(
    'INSERT INTO values_data (project_id, alternative_id, criterion_id, value) VALUES (?, ?, ?, ?)'
  );
  const insertMany = db.transaction((items) => {
    for (const v of items) {
      insert.run(project.id, v.alternative_id, v.criterion_id, Number(v.value));
    }
  });
  insertMany(values);

  res.json({ success: true, message: '原始数据保存成功', data: { count: values.length } });
});

// Get values data
router.get('/projects/:projectId/values', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const values = db.prepare(`
    SELECT v.alternative_id, a.name AS alternative_name,
           v.criterion_id, c.name AS criterion_name,
           v.value
    FROM values_data v
    JOIN alternatives a ON v.alternative_id = a.id
    JOIN criteria c ON v.criterion_id = c.id
    WHERE v.project_id = ?
    ORDER BY v.alternative_id, v.criterion_id
  `).all(project.id);

  res.json({ success: true, message: '获取原始数据成功', data: values });
});

// Clear values data
router.delete('/projects/:projectId/values', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  db.prepare('DELETE FROM values_data WHERE project_id = ?').run(project.id);
  res.json({ success: true, message: '原始数据清空成功', data: { project_id: Number(project.id) } });
});

module.exports = router;
