const express = require('express');
const cors = require('cors');
const { getDb } = require('./db');

const projectsRouter = require('./routes/projects');
const alternativesRouter = require('./routes/alternatives');
const criteriaRouter = require('./routes/criteria');
const valuesRouter = require('./routes/values');
const importRouter = require('./routes/import');
const analyzeRouter = require('./routes/analyze');
const aiRouter = require('./routes/ai');
const templatesRouter = require('./routes/templates');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
getDb();

// ===== Routes =====

// Projects CRUD
app.use('/api/projects', projectsRouter);

// Alternatives (project-scoped + item-scoped)
app.use('/api', alternativesRouter);

// Criteria (project-scoped + item-scoped)
app.use('/api', criteriaRouter);

// Values data (project-scoped)
app.use('/api', valuesRouter);

// Excel import
app.use('/api/import', importRouter);

// Analysis and results (project-scoped)
app.use('/api', analyzeRouter);

// AI features
app.use('/api/ai', aiRouter);

// AI explanation (project-scoped, GET only)
app.get('/api/projects/:projectId/ai-explanation', (req, res) => {
  const db = getDb();
  const explanation = db.prepare(
    'SELECT * FROM ai_explanations WHERE project_id = ? ORDER BY created_at DESC LIMIT 1'
  ).get(req.params.projectId);

  if (!explanation) {
    return res.status(404).json({ success: false, message: '暂无 AI 推荐理由' });
  }

  try {
    explanation.key_factors = JSON.parse(explanation.key_factors);
  } catch {
    explanation.key_factors = [];
  }

  res.json({ success: true, message: '获取 AI 推荐理由成功', data: explanation });
});

// Templates
app.use('/api/templates', templatesRouter);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    message: '服务器内部错误，请稍后重试',
    error: err.message
  });
});

app.listen(PORT, () => {
  console.log(`评价助手后端服务已启动: http://localhost:${PORT}`);
  console.log(`API 基础地址: http://localhost:${PORT}/api`);
});

module.exports = app;
