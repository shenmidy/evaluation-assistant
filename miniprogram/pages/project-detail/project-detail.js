const api = require('../../utils/api')

Page({
  data: {
    projectId: '',
    project: null,
    preferenceRatioText: '',
    alternatives: [],
    criteria: [],
    values: [],
    results: null,
    resultsRanking: [],
    weights: [],
    aiExplanation: null,
    aiExplanationText: '',
    loading: true
  },

  onLoad(options) {
    this.setData({ projectId: options.id })
    this.loadFullData()
  },

  async loadFullData() {
    this.setData({ loading: true })
    try {
      const res = await api.request({ url: `/projects/${this.data.projectId}/full` })
      if (res.success && res.data) {
        const d = res.data

        // Build values lookup map and attach to alternatives
        const criteriaList = d.criteria || []
        const valuesMap = {}
        if (d.values) {
          d.values.forEach(v => {
            valuesMap[`${v.alternative_id}_${v.criterion_id}`] = v.value
          })
        }

        // Attach cell values to each alternative aligned with criteria order
        const alternatives = (d.alternatives || []).map(alt => {
          const cellValues = criteriaList.map(cri => {
            const key = `${alt.id}_${cri.id}`
            return valuesMap[key] !== undefined ? valuesMap[key] : '-'
          })
          return { ...alt, cellValues }
        })

        // Format preference ratio
        const ratio = d.project ? ((d.project.preference_ratio || 0.5) * 100).toFixed(0) : '50'
        const preferenceRatioText = ratio + '%'

        // Format results ranking scores
        const resultsRanking = (d.results && d.results.ranking)
          ? d.results.ranking.map(item => ({
              ...item,
              scoreDisplay: (item.score * 100).toFixed(1)
            }))
          : []

        // Format AI explanation
        let aiExplanationText = ''
        if (d.aiExplanation) {
          aiExplanationText = d.aiExplanation.reason || d.aiExplanation.summary || d.aiExplanation.explanation || ''
        }

        this.setData({
          project: d.project,
          preferenceRatioText,
          alternatives,
          criteria: criteriaList,
          values: d.values || [],
          results: d.results || null,
          resultsRanking,
          weights: d.weights || [],
          aiExplanation: d.aiExplanation || null,
          aiExplanationText,
          loading: false
        })
      }
    } catch (e) {
      this.setData({ loading: false })
    }

    // Try to load AI explanation if not in full data
    if (!this.data.aiExplanation) {
      try {
        const aiRes = await api.request({ url: `/projects/${this.data.projectId}/ai-explanation` })
        if (aiRes.success && aiRes.data) {
          const exp = aiRes.data
          const text = exp.reason || exp.summary || exp.explanation || ''
          this.setData({ aiExplanation: exp, aiExplanationText: text })
        }
      } catch (e) {}
    }
  },

  onDelete() {
    wx.showModal({
      title: '确认删除',
      content: '确定删除此项目吗？所有数据将被清除。',
      confirmColor: '#d93025',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.request({ url: `/projects/${this.data.projectId}`, method: 'DELETE' })
            wx.showToast({ title: '已删除', icon: 'success' })
            setTimeout(() => wx.navigateBack(), 1500)
          } catch (e) {}
        }
      }
    })
  },

  onReAnalyze() {
    wx.navigateTo({ url: `/pages/result/result?projectId=${this.data.projectId}` })
  }
})
