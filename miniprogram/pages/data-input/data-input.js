const api = require('../../utils/api')

Page({
  data: {
    projectId: '',
    projectName: '',
    alternatives: [],
    criteria: [],
    valuesExist: false
  },

  onLoad(options) {
    this.setData({
      projectId: options.projectId,
      projectName: decodeURIComponent(options.projectName || '')
    })
    this.loadData()
  },

  async loadData() {
    wx.showLoading({ title: '加载中...' })
    try {
      const [altRes, criRes] = await Promise.all([
        api.request({ url: `/projects/${this.data.projectId}/alternatives` }),
        api.request({ url: `/projects/${this.data.projectId}/criteria` })
      ])

      const criteria = criRes.data || []
      const rawAlts = altRes.data || []

      // Load existing values
      let valuesExist = false
      const valueMap = {}
      try {
        const valRes = await api.request({ url: `/projects/${this.data.projectId}/values` })
        if (valRes.success && valRes.data && valRes.data.length > 0) {
          valuesExist = true
          valRes.data.forEach(v => {
            valueMap[`${v.alternative_id}_${v.criterion_id}`] = String(v.value)
          })
        }
      } catch (e) {}

      // Build cellValues per alternative
      const alternatives = rawAlts.map(alt => {
        const cellValues = criteria.map(cri => {
          const key = `${alt.id}_${cri.id}`
          return valueMap[key] || ''
        })
        return { ...alt, cellValues }
      })

      // Keep a separate values store for read-without-rerender
      this._values = {}
      for (let i = 0; i < alternatives.length; i++) {
        for (let j = 0; j < criteria.length; j++) {
          this._values[`${i}_${j}`] = alternatives[i].cellValues[j]
        }
      }

      this.setData({ alternatives, criteria, valuesExist })
    } catch (e) {}
    wx.hideLoading()
  },

  // Only update on blur, not on every keystroke
  onCellBlur(e) {
    const { altIdx, criIdx } = e.currentTarget.dataset
    const val = e.detail.value
    const key = `${altIdx}_${criIdx}`
    this._values[key] = val
    this.setData({ [`alternatives[${altIdx}].cellValues[${criIdx}]`]: val })
  },

  onSaveAndAnalyze() {
    const { alternatives, criteria, valuesExist } = this.data

    // Validate using _values (live) merged with cellValues (initial)
    for (let i = 0; i < alternatives.length; i++) {
      const alt = alternatives[i]
      for (let j = 0; j < criteria.length; j++) {
        const key = `${i}_${j}`
        const val = this._values[key]
        if (val === '' || val === undefined || val === null) {
          wx.showToast({ title: `「${alt.name}」的「${criteria[j].name}」不能为空`, icon: 'none' })
          return
        }
        if (isNaN(parseFloat(val))) {
          wx.showToast({ title: `「${alt.name}」的「${criteria[j].name}」必须为数字`, icon: 'none' })
          return
        }
      }
    }

    wx.showLoading({ title: '保存数据...' })

    const doSave = async () => {
      if (valuesExist) {
        await api.request({
          url: `/projects/${this.data.projectId}/values`,
          method: 'DELETE'
        })
      }

      const values = []
      for (let i = 0; i < alternatives.length; i++) {
        for (let j = 0; j < criteria.length; j++) {
          values.push({
            alternative_id: alternatives[i].id,
            criterion_id: criteria[j].id,
            value: parseFloat(this._values[`${i}_${j}`])
          })
        }
      }

      await api.request({
        url: `/projects/${this.data.projectId}/values`,
        method: 'POST',
        data: { values }
      })

      wx.hideLoading()
      wx.navigateTo({
        url: `/pages/result/result?projectId=${this.data.projectId}`
      })
    }

    doSave().catch(() => wx.hideLoading())
  }
})
