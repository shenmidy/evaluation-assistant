const api = require('../../utils/api')

Page({
  data: {
    step: 'upload',
    fileName: '',
    parsedData: null,
    previewRows: [],
    criteriaTypes: [],
    criteriaWeights: {},
    projectName: '',
    preferenceRatio: 50,
    sceneOptions: ['消费决策', '市场调研', '课程评价', '竞品分析', '其他'],
    scene: '',
    aiDetecting: false,
    detectedTypes: null,
    projectId: null
  },

  onChooseFile() {
    const that = this
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['xlsx', 'xls'],
      success(fileRes) {
        const filePath = fileRes.tempFiles[0].path
        const fileName = fileRes.tempFiles[0].name
        that.setData({ fileName })
        that.uploadAndParse(filePath)
      }
    })
  },

  async uploadAndParse(filePath) {
    wx.showLoading({ title: '解析中...' })
    try {
      const res = await api.uploadFile('/import/excel', filePath, 'file')
      wx.hideLoading()
      if (res.success && res.data) {
        const parsed = res.data
        // Default all criteria as benefit
        const types = parsed.criteria.map(() => 'benefit')
        const weights = {}
        parsed.criteria.forEach((_, i) => { weights[i] = '10' })

        // Pre-build preview rows with attached cells
        const previewRows = (parsed.alternatives || []).map((name, i) => ({
          name,
          cells: (parsed.matrix && parsed.matrix[i]) ? parsed.matrix[i] : []
        }))

        this.setData({
          step: 'preview',
          parsedData: parsed,
          previewRows,
          criteriaTypes: types,
          criteriaWeights: weights
        })
      }
    } catch (e) {
      wx.hideLoading()
    }
  },

  onTypeToggle(e) {
    const idx = e.currentTarget.dataset.idx
    const types = [...this.data.criteriaTypes]
    types[idx] = types[idx] === 'benefit' ? 'cost' : 'benefit'
    this.setData({ criteriaTypes: types })
  },

  onWeightInput(e) {
    const idx = e.currentTarget.dataset.idx
    this.setData({ [`criteriaWeights.${idx}`]: e.detail.value })
  },

  // AI detect types
  async onAiDetect() {
    const { parsedData } = this.data
    if (!parsedData || !parsedData.criteria) return

    this.setData({ aiDetecting: true })
    try {
      const res = await api.request({
        url: '/ai/detect-criteria-types',
        method: 'POST',
        data: {
          criteria: parsedData.criteria,
          alternatives: parsedData.alternatives,
          matrix: parsedData.matrix
        }
      })

      if (res.success && res.data && res.data.criteria) {
        const types = []
        const weights = {}
        res.data.criteria.forEach((c, i) => {
          types.push(c.type || 'benefit')
          weights[i] = String(c.suggested_user_weight || 10)
        })
        this.setData({
          criteriaTypes: types,
          criteriaWeights: weights,
          detectedTypes: res.data.criteria
        })
        wx.showToast({ title: 'AI 判断完成，请确认', icon: 'success' })
      }
    } catch (e) {}
    this.setData({ aiDetecting: false })
  },

  onNameInput(e) { this.setData({ projectName: e.detail.value }) },
  onSceneChange(e) { this.setData({ scene: this.data.sceneOptions[e.detail.value] }) },
  onRatioChange(e) { this.setData({ preferenceRatio: e.detail.value }) },

  async onConfirmImport() {
    const { projectName, parsedData, criteriaTypes, criteriaWeights, preferenceRatio, scene } = this.data
    if (!projectName.trim()) {
      wx.showToast({ title: '请输入项目名称', icon: 'none' })
      return
    }

    const criteria = parsedData.criteria.map((name, i) => ({
      name,
      type: criteriaTypes[i],
      user_weight: parseFloat(criteriaWeights[i]) || 10
    }))

    wx.showLoading({ title: '导入中...' })
    try {
      const res = await api.request({
        url: '/import/save',
        method: 'POST',
        data: {
          project: {
            name: projectName.trim(),
            scene,
            preference_ratio: preferenceRatio / 100
          },
          alternatives: parsedData.alternatives,
          criteria,
          matrix: parsedData.matrix
        }
      })

      wx.hideLoading()
      if (res.success) {
        this.setData({ projectId: res.data.project_id })
        wx.showModal({
          title: '导入成功',
          content: '数据已保存，是否立即开始分析？',
          confirmColor: '#1a1a1a',
          success: (modalRes) => {
            if (modalRes.confirm) {
              wx.redirectTo({ url: `/pages/result/result?projectId=${res.data.project_id}` })
            } else {
              wx.redirectTo({ url: '/pages/index/index' })
            }
          }
        })
      }
    } catch (e) {
      wx.hideLoading()
    }
  },

  onReset() {
    this.setData({
      step: 'upload', fileName: '', parsedData: null,
      criteriaTypes: [], criteriaWeights: {}, detectedTypes: null, projectName: ''
    })
  }
})
