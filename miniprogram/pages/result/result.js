const api = require('../../utils/api')

Page({
  data: {
    projectId: '',
    loading: true,
    project: null,
    recommended: null,
    recScore: '',
    ranking: [],
    rankingForBar: [],
    weights: [],
    normalizedMatrix: null,
    aiExplanation: '',
    aiLoading: false,
    aiError: false,
    preferenceRatio: 0.5,
    ratioDisplay: '',
    entropyRatioDisplay: ''
  },

  onLoad(options) {
    this.setData({ projectId: options.projectId })
    this.runAnalysis()
  },

  formatData(data) {
    const preferenceRatio = (data.project && data.project.preference_ratio) || 0.5
    const recScore = ((data.recommended.score || 0) * 100).toFixed(1)

    const maxScore = Math.max(...(data.ranking || []).map(r => r.score), 0.001)

    const ranking = (data.ranking || []).map(item => ({
      ...item,
      scoreDisplay: (item.score * 100).toFixed(1),
      barWidth: (item.score / maxScore * 100).toFixed(1)
    }))

    const weights = (data.weights || []).map(item => ({
      ...item,
      entropyDisplay: (item.entropy_weight * 100).toFixed(1),
      userDisplay: (item.user_weight_normalized * 100).toFixed(1),
      finalDisplay: (item.final_weight * 100).toFixed(1)
    }))

    const ratioDisplay = (preferenceRatio * 100).toFixed(0)
    const entropyRatioDisplay = ((1 - preferenceRatio) * 100).toFixed(0)

    return {
      project: data.project,
      recommended: data.recommended,
      recScore,
      ranking,
      weights,
      normalizedMatrix: data.normalized_matrix,
      preferenceRatio,
      ratioDisplay,
      entropyRatioDisplay,
      loading: false
    }
  },

  async runAnalysis() {
    this.setData({ loading: true })
    try {
      const res = await api.request({
        url: `/projects/${this.data.projectId}/analyze`,
        method: 'POST'
      })

      if (res.success && res.data) {
        this.setData(this.formatData(res.data))
      }
    } catch (e) {
      this.setData({ loading: false })
    }
  },

  async onAiExplain() {
    const { projectId, project, recommended, ranking, weights, normalizedMatrix, preferenceRatio } = this.data
    this.setData({ aiLoading: true, aiError: false })

    try {
      const res = await api.request({
        url: '/ai/explain-result',
        method: 'POST',
        data: {
          project: {
            id: projectId,
            name: project ? project.name : '',
            scene: project ? project.scene : '',
            preference_ratio: preferenceRatio
          },
          recommended,
          ranking,
          weights,
          normalized_matrix: normalizedMatrix,
          save_to_history: true
        }
      })

      if (res.success && res.data) {
        const exp = res.data
        const parts = []
        if (exp.summary) parts.push(exp.summary)
        if (exp.reason) parts.push(exp.reason)
        if (exp.key_factors && exp.key_factors.length > 0) {
          parts.push('\n关键因素：')
          exp.key_factors.forEach(f => parts.push('  - ' + f))
        }
        if (exp.suggestion) parts.push('\n建议：' + exp.suggestion)
        this.setData({ aiExplanation: parts.join('\n') })
      }
    } catch (e) {
      this.setData({ aiError: true })
    }
    this.setData({ aiLoading: false })
  },

  onBackHome() {
    wx.navigateBack({ delta: 10, fail: () => wx.redirectTo({ url: '/pages/index/index' }) })
  }
})
