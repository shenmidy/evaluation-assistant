const api = require('../../utils/api')

Page({
  data: {
    projectId: '',
    projectName: '',
    alternatives: [],
    inputValue: '',
    editingId: null,
    editingValue: ''
  },

  onLoad(options) {
    this.setData({
      projectId: options.projectId,
      projectName: decodeURIComponent(options.projectName || '')
    })
    this.loadAlternatives()
  },

  async loadAlternatives() {
    try {
      const res = await api.request({ url: `/projects/${this.data.projectId}/alternatives` })
      if (res.success && res.data) {
        this.setData({ alternatives: res.data })
      }
    } catch (e) {}
  },

  onInputChange(e) { this.setData({ inputValue: e.detail.value }) },

  async onAdd() {
    const name = this.data.inputValue.trim()
    if (!name) { wx.showToast({ title: '请输入候选对象名称', icon: 'none' }); return }

    try {
      const res = await api.request({
        url: `/projects/${this.data.projectId}/alternatives`,
        method: 'POST',
        data: { name }
      })
      if (res.success) {
        this.setData({ inputValue: '' })
        this.loadAlternatives()
      }
    } catch (e) {}
  },

  onStartEdit(e) {
    const { id, name } = e.currentTarget.dataset
    this.setData({ editingId: id, editingValue: name })
  },

  onEditInput(e) { this.setData({ editingValue: e.detail.value }) },

  async onSaveEdit() {
    const { editingId, editingValue } = this.data
    const name = editingValue.trim()
    if (!name) { wx.showToast({ title: '名称不能为空', icon: 'none' }); return }

    try {
      await api.request({
        url: `/alternatives/${editingId}`,
        method: 'PUT',
        data: { name }
      })
      this.setData({ editingId: null, editingValue: '' })
      this.loadAlternatives()
    } catch (e) {}
  },

  onCancelEdit() {
    this.setData({ editingId: null, editingValue: '' })
  },

  async onDelete(e) {
    const { id, name } = e.currentTarget.dataset
    wx.showModal({
      title: '确认删除',
      content: `确定删除「${name}」吗？`,
      confirmColor: '#d93025',
      success: async (res) => {
        if (res.confirm) {
          try {
            await api.request({ url: `/alternatives/${id}`, method: 'DELETE' })
            this.loadAlternatives()
          } catch (e) {}
        }
      }
    })
  },

  onContinue() {
    const { alternatives } = this.data
    if (alternatives.length < 2) {
      wx.showToast({ title: '请至少添加 2 个候选对象', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/criteria/criteria?projectId=${this.data.projectId}&projectName=${encodeURIComponent(this.data.projectName)}`
    })
  }
})
