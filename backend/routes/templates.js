const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Built-in templates
const templates = [
  {
    id: 1,
    name: '耳机购买决策模板',
    scene: '消费决策',
    description: '比较耳机的价格、评分、续航和重量',
    alternatives: ['A耳机', 'B耳机', 'C耳机'],
    criteria: [
      { name: '价格', type: 'cost', user_weight: 40 },
      { name: '评分', type: 'benefit', user_weight: 30 },
      { name: '续航', type: 'benefit', user_weight: 20 },
      { name: '重量', type: 'cost', user_weight: 10 }
    ],
    matrix: [
      [199, 4.6, 30, 180],
      [299, 4.8, 40, 210],
      [159, 4.4, 25, 160]
    ]
  },
  {
    id: 2,
    name: '奶茶店选择模板',
    scene: '消费决策',
    description: '比较奶茶店的价格、口味评分、距离和出餐速度',
    alternatives: ['蜜雪冰城', '古茗', '茶百道', '瑞幸咖啡'],
    criteria: [
      { name: '价格', type: 'cost', user_weight: 35 },
      { name: '口味评分', type: 'benefit', user_weight: 30 },
      { name: '距离', type: 'cost', user_weight: 20 },
      { name: '出餐速度', type: 'benefit', user_weight: 15 }
    ],
    matrix: [
      [8, 4.2, 500, 3],
      [15, 4.5, 800, 4],
      [12, 4.3, 300, 5],
      [18, 4.0, 200, 2]
    ]
  },
  {
    id: 3,
    name: '学习App对比模板',
    scene: '课程评价',
    description: '比较学习App的价格、课程数量、用户评分和广告数量',
    alternatives: ['App A', 'App B', 'App C'],
    criteria: [
      { name: '价格', type: 'cost', user_weight: 35 },
      { name: '课程数量', type: 'benefit', user_weight: 25 },
      { name: '用户评分', type: 'benefit', user_weight: 25 },
      { name: '广告数量', type: 'cost', user_weight: 15 }
    ],
    matrix: [
      [99, 200, 4.5, 10],
      [149, 350, 4.7, 15],
      [79, 150, 4.2, 5]
    ]
  }
];

// Get template list
router.get('/', (_req, res) => {
  const list = templates.map(t => ({
    id: t.id,
    name: t.name,
    scene: t.scene,
    description: t.description
  }));
  res.json({ success: true, message: '获取模板列表成功', data: list });
});

// Create project from template
router.post('/:templateId/create', (req, res) => {
  const template = templates.find(t => t.id === Number(req.params.templateId));
  if (!template) {
    return res.status(404).json({ success: false, message: '模板不存在' });
  }

  const { name } = req.body;
  const db = getDb();

  const saveAll = db.transaction(() => {
    // Create project
    const proj = db.prepare(
      'INSERT INTO projects (name, description, scene, preference_ratio) VALUES (?, ?, ?, ?)'
    ).run(
      name || template.name,
      template.description,
      template.scene,
      0.5
    );
    const projectId = proj.lastInsertRowid;

    // Insert alternatives
    const insertAlt = db.prepare('INSERT INTO alternatives (project_id, name) VALUES (?, ?)');
    const altIds = [];
    for (const altName of template.alternatives) {
      const r = insertAlt.run(projectId, altName);
      altIds.push(r.lastInsertRowid);
    }

    // Insert criteria
    const insertCrit = db.prepare(
      'INSERT INTO criteria (project_id, name, type, user_weight) VALUES (?, ?, ?, ?)'
    );
    const critIds = [];
    for (const c of template.criteria) {
      const r = insertCrit.run(projectId, c.name, c.type, c.user_weight);
      critIds.push(r.lastInsertRowid);
    }

    // Insert values
    const insertVal = db.prepare(
      'INSERT INTO values_data (project_id, alternative_id, criterion_id, value) VALUES (?, ?, ?, ?)'
    );
    for (let i = 0; i < template.matrix.length; i++) {
      for (let j = 0; j < template.matrix[i].length; j++) {
        insertVal.run(projectId, Number(altIds[i]), Number(critIds[j]), template.matrix[i][j]);
      }
    }

    return projectId;
  });

  const projectId = saveAll();
  res.status(201).json({ success: true, message: '根据模板创建项目成功', data: { project_id: Number(projectId) } });
});

module.exports = router;
