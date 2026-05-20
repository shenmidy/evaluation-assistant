const api = require('../../utils/api')

Page({
  data: {
    projectId: '',
    projectName: '',
    criteria: [],
    showForm: false,
    editingId: null,
    formName: '',
    formType: 'benefit',
    formWeight: '',
    preferenceRatio: 0.5,
    aiLoading: false,
    typeOptions: [
      { label: '正向指标 (越高越好)', value: 'benefit' },
      { label: '负向指标 (越低越好)', value: 'cost' }
    ]
  },

  onLoad(options) {
    this.setData({
      projectId: options.projectId,
      projectName: decodeURIComponent(options.projectName || '')
    })
    this.loadCriteria()
    this.loadProjectInfo()
  },

  async loadProjectInfo() {
    try {
      const res = await api.request({ url: `/projects/${this.data.projectId}` })
      if (res.success && res.data) {
        this.setData({ preferenceRatio: res.data.preference_ratio * 100 })
      }
    } catch (e) {}
  },

  async loadCriteria() {
    try {
      const res = await api.request({ url: `/projects/${this.data.projectId}/criteria` })
      if (res.success && res.data) {
        this.setData({ criteria: res.data })
      }
    } catch (e) {}
  },

  // Form
  onShowForm() {
    this.setData({
      showForm: true,
      editingId: null,
      formName: '',
      formType: 'benefit',
      formWeight: ''
    })
  },
  onHideForm() {
    this.setData({ showForm: false, editingId: null })
  },
  onNameInput(e) { this.setData({ formName: e.detail.value }) },
  onTypeChange(e) {
    this.setData({ formType: this.data.typeOptions[e.detail.value].value })
  },
  onWeightInput(e) { this.setData({ formWeight: e.detail.value }) },

  async onSaveCriterion() {
    const { formName, formType, formWeight } = this.data
    const name = formName.trim()
    const weight = parseFloat(formWeight)
    if (!name) { wx.showToast({ title: '请输入指标名称', icon: 'none' }); return }
    if (isNaN(weight) || weight < 0) { wx.showToast({ title: '请输入有效的非负权重', icon: 'none' }); return }

    try {
      await api.request({
        url: `/projects/${this.data.projectId}/criteria`,
        method: 'POST',
        data: { name, type: formType, user_weight: weight }
      })
      this.onHideForm()
      this.loadCriteria()
    } catch (e) {}
  },

  // Edit
  onStartEdit(e) {
    const item = e.currentTarget.dataset.item
    this.setData({
      showForm: true,
      editingId: item.id,
      formName: item.name,
      formType: item.type,
      formWeight: String(item.user_weight)
    })
  },

  async onUpdateCriterion() {
    const { editingId, formName, formType, formWeight } = this.data
    const name = formName.trim()
    const weight = parseFloat(formWeight)
    if (!name) { wx.showToast({ title: '请输入指标名称', icon: 'none' }); return }
    if (isNaN(weight) || weight < 0) { wx.showToast({ title: '请输入有效的非负权重', icon: 'none' }); return }

    try {
      await api.request({
        url: `/criteria/${editingId}`,
        method: 'PUT',
        data: { name, type: formType, user_weight: weight }
      })
      this.onHideForm()
      this.loadCriteria()
    } catch (e) {}
  },

  async onDelete(e) {
    const { id, name } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: `确定删除指标「${name}」吗？`,
      confirmColor: '#d93025',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.request({ url: `/criteria/${id}`, method: 'DELETE' })
            this.loadCriteria()
          } catch (e) {}
        }
      }
    })
  },

  // AI recommend
  async onAiRecommend() {
    const { projectId, projectName } = this.data
    this.setData({ aiLoading: true })

    try {
      const altRes = await api.request({ url: `/projects/${projectId}/alternatives` })
      const alternatives = altRes.data ? altRes.data.map(a => a.name) : []

      const projRes = await api.request({ url: `/projects/${projectId}` })
      const project = projRes.data || {}

      const aiRes = await api.request({
        url: '/ai/generate-criteria',
        method: 'POST',
        data: {
          project_name: projectName,
          scene: project.scene || '',
          description: project.description || '',
          alternatives
        }
      })

      if (aiRes.success && aiRes.data && aiRes.data.criteria) {
        this.showAiPreview(aiRes.data.criteria)
      }
    } catch (e) {
      wx.showToast({ title: 'AI 推荐失败，请手动添加', icon: 'none' })
    }
    this.setData({ aiLoading: false })
  },

  showAiPreview(aiCriteria) {
    const that = this
    const items = aiCriteria.map(c => `${c.name} (${c.type === 'benefit' ? '正向' : '负向'}, 权重:${c.user_weight})`).join('\n')
    wx.showModal({
      title: 'AI 推荐指标',
      content: `以下为 AI 推荐的指标：\n\n${items}\n\n是否采纳并批量添加？`,
      confirmColor: '#1a1a1a',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.request({
              url: `/projects/${that.data.projectId}/criteria/batch`,
              method: 'POST',
              data: {
                criteria: aiCriteria.map(c => ({
                  name: c.name,
                  type: c.type,
                  user_weight: c.user_weight || 10
                }))
              }
            })
            that.loadCriteria()
            wx.showToast({ title: 'AI 推荐指标已添加', icon: 'success' })
          } catch (e) {}
        }
      }
    })
  },

  // Preference ratio
  onRatioChange(e) {
    this.setData({ preferenceRatio: e.detail.value })
  },

  async onSaveRatio() {
    try {
      await api.request({
        url: `/projects/${this.data.projectId}`,
        method: 'PUT',
        data: { preference_ratio: this.data.preferenceRatio / 100 }
      })
      wx.showToast({ title: '偏好占比已更新', icon: 'success' })
    } catch (e) {}
  },

  onContinue() {
    const { criteria } = this.data
    if (criteria.length < 2) {
      wx.showToast({ title: '请至少添加 2 个评价指标', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/data-input/data-input?projectId=${this.data.projectId}&projectName=${encodeURIComponent(this.data.projectName)}`
    })
  }
})
