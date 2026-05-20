const express = require('express');
const router = express.Router();
const { callAI, parseAIJson } = require('../utils/ai');
const { getDb } = require('../db');

// AI generate criteria
router.post('/generate-criteria', async (req, res) => {
  try {
    const { project_name, scene, description, alternatives, count, preference_style } = req.body;
    if (!project_name) {
      return res.status(400).json({ success: false, message: '项目名称不能为空' });
    }

    const prompt = `你是一个消费决策分析专家。请根据以下信息推荐${count || 4}个评价指标：

项目名称：${project_name}
评价场景：${scene || '未指定'}
项目描述：${description || '未提供'}
候选对象：${alternatives ? alternatives.join('、') : '未提供'}
${preference_style ? `用户偏好：${preference_style}` : ''}

请以JSON格式返回，格式如下：
{
  "criteria": [
    {
      "name": "指标名称",
      "type": "benefit或cost",
      "user_weight": 建议权重(数字，所有指标权重之和应为100),
      "reason": "推荐原因"
    }
  ]
}

注意：
1. type必须是"benefit"(正向指标，越大越好)或"cost"(负向指标，越小越好)
2. user_weight是所有指标的建议权重，总和应为100
3. 只返回JSON，不要其他内容`;

    const response = await callAI([
      { role: 'system', content: '你是一个专业的消费决策分析助手，擅长设计评价指标体系。请始终以JSON格式返回结果。' },
      { role: 'user', content: prompt }
    ]);

    const result = parseAIJson(response);
    res.json({
      success: true,
      message: 'AI 推荐指标生成成功',
      data: {
        criteria: result.criteria,
        tips: 'AI 生成结果仅作为建议，用户可以根据实际情况修改指标类型和权重'
      }
    });
  } catch (err) {
    console.error('AI generate-criteria error:', err.message);
    res.status(500).json({
      success: false,
      message: 'AI 推荐指标生成失败，请稍后重试',
      error: 'AI_SERVICE_ERROR'
    });
  }
});

// AI detect criteria types from Excel
router.post('/detect-criteria-types', async (req, res) => {
  try {
    const { criteria, scene, project_name } = req.body;
    if (!Array.isArray(criteria) || criteria.length === 0) {
      return res.status(400).json({ success: false, message: '指标列表不能为空' });
    }

    const prompt = `请判断以下评价指标属于正向指标(benefit，越大越好)还是负向指标(cost，越小越好)：

指标列表：${criteria.join('、')}
评价场景：${scene || '未指定'}
项目名称：${project_name || '未提供'}

请以JSON格式返回判断结果：
{
  "criteria": [
    {
      "name": "指标名称",
      "type": "benefit或cost",
      "confidence": 0.9,
      "reason": "判断理由",
      "suggested_user_weight": 25,
      "need_review": false
    }
  ]
}

注意：
1. type必须是"benefit"或"cost"
2. confidence是置信度(0-1)，如果不太确定可以降低
3. need_review为true表示需要用户重点检查
4. suggested_user_weight是建议权重，所有指标权重之和应为100
5. 只返回JSON，不要其他内容`;

    const response = await callAI([
      { role: 'system', content: '你是一个数据分析专家，擅长判断评价指标类型。请始终以JSON格式返回结果。' },
      { role: 'user', content: prompt }
    ]);

    const result = parseAIJson(response);
    res.json({
      success: true,
      message: 'AI 指标类型判断成功',
      data: {
        criteria: result.criteria,
        tips: '请用户在保存前确认 AI 判断结果，尤其是置信度较低的指标'
      }
    });
  } catch (err) {
    console.error('AI detect-criteria-types error:', err.message);
    res.status(500).json({
      success: false,
      message: 'AI 指标类型判断失败，请手动设置指标类型',
      error: 'AI_SERVICE_ERROR'
    });
  }
});

// AI explain result
router.post('/explain-result', async (req, res) => {
  try {
    const { project, recommended, ranking, weights, save_to_history } = req.body;
    if (!project || !recommended || !ranking) {
      return res.status(400).json({ success: false, message: '请求参数不完整' });
    }

    const prompt = `请根据以下综合评价分析结果，生成一段通俗易懂的推荐理由和结果说明：

项目名称：${project.name}
评价场景：${project.scene || '未指定'}
用户偏好占比：${(project.preference_ratio * 100).toFixed(0)}%（0%为完全客观，100%为完全主观）

推荐对象：${recommended.name}（综合得分：${recommended.score}）

完整排名：
${ranking.map(r => `第${r.rank}名：${r.name}（得分：${r.score}）`).join('\n')}

各指标权重：
${weights.map(w => `- ${w.criterion_name}（${w.type === 'benefit' ? '正向指标' : '负向指标'}）：熵权法权重 ${w.entropy_weight}，用户偏好权重 ${w.user_weight_normalized}，最终权重 ${w.final_weight}`).join('\n')}

请以JSON格式返回：
{
  "summary": "一句话总结推荐结果",
  "reason": "详细推荐理由（100-200字）",
  "key_factors": ["关键影响因素1", "关键影响因素2", "关键影响因素3"],
  "suggestion": "给用户的建议（如调整权重重新分析等）"
}

要求：
1. 语言通俗易懂，不使用过多数学术语
2. 基于提供的数据进行分析，不凭空编造
3. key_factors列出3个最重要的影响因子
4. 只返回JSON，不要其他内容`;

    const response = await callAI([
      { role: 'system', content: '你是一个消费决策分析专家，擅长用通俗语言解释数据分析结果。请始终以JSON格式返回结果。' },
      { role: 'user', content: prompt }
    ]);

    const result = parseAIJson(response);

    // Save to history if requested
    let saved = false;
    if (save_to_history && project.id) {
      const db = getDb();
      // Delete old explanations for this project
      db.prepare('DELETE FROM ai_explanations WHERE project_id = ?').run(project.id);
      // Insert new
      db.prepare(
        'INSERT INTO ai_explanations (project_id, summary, reason, key_factors, suggestion) VALUES (?, ?, ?, ?, ?)'
      ).run(
        project.id,
        result.summary || '',
        result.reason || '',
        JSON.stringify(result.key_factors || []),
        result.suggestion || ''
      );
      saved = true;
    }

    res.json({
      success: true,
      message: 'AI 推荐理由生成成功',
      data: {
        summary: result.summary,
        reason: result.reason,
        key_factors: result.key_factors,
        suggestion: result.suggestion,
        saved
      }
    });
  } catch (err) {
    console.error('AI explain-result error:', err.message);
    res.status(500).json({
      success: false,
      message: 'AI 推荐理由生成失败，请稍后重试',
      error: 'AI_SERVICE_ERROR'
    });
  }
});

module.exports = router;
