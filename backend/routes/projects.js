const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Create project
router.post('/', (req, res) => {
  const { name, description, scene, preference_ratio } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: '项目名称不能为空' });
  }
  if (preference_ratio != null && (preference_ratio < 0 || preference_ratio > 1)) {
    return res.status(400).json({ success: false, message: '用户偏好占比必须在 0 到 1 之间' });
  }

  const db = getDb();
  const result = db.prepare(
    'INSERT INTO projects (name, description, scene, preference_ratio) VALUES (?, ?, ?, ?)'
  ).run(name.trim(), description || '', scene || '', preference_ratio ?? 0.5);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ success: true, message: '项目创建成功', data: project });
});

// Get project list
router.get('/', (_req, res) => {
  const db = getDb();
  const projects = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  res.json({ success: true, message: '获取项目列表成功', data: projects });
});

// Get project detail
router.get('/:projectId', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }
  res.json({ success: true, message: '获取项目详情成功', data: project });
});

// Update project
router.put('/:projectId', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { name, description, scene, preference_ratio } = req.body;
  if (preference_ratio != null && (preference_ratio < 0 || preference_ratio > 1)) {
    return res.status(400).json({ success: false, message: '用户偏好占比必须在 0 到 1 之间' });
  }

  db.prepare(
    'UPDATE projects SET name = ?, description = ?, scene = ?, preference_ratio = ? WHERE id = ?'
  ).run(
    name ?? project.name,
    description ?? project.description,
    scene ?? project.scene,
    preference_ratio ?? project.preference_ratio,
    project.id
  );

  res.json({ success: true, message: '项目修改成功', data: { id: project.id } });
});

// Delete project
router.delete('/:projectId', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  db.prepare('DELETE FROM projects WHERE id = ?').run(project.id);
  res.json({ success: true, message: '项目删除成功', data: { id: project.id } });
});

module.exports = router;
