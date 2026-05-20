const api = require('../../utils/api')

Page({
  data: {
    recentProjects: []
  },

  onShow() {
    this.loadRecentProjects()
  },

  async loadRecentProjects() {
    try {
      const res = await api.request({ url: '/projects' })
      if (res.success && res.data) {
        const projects = res.data.slice(0, 5)
        this.setData({ recentProjects: projects })
      }
    } catch (e) {
      // silently fail for recent projects
    }
  },

  onCreateProject() {
    wx.navigateTo({ url: '/pages/project-create/project-create' })
  },

  onExcelImport() {
    wx.navigateTo({ url: '/pages/excel-import/excel-import' })
  },

  onViewHistory() {
    wx.navigateTo({ url: '/pages/history/history' })
  },

  onProjectTap(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: `/pages/project-detail/project-detail?id=${id}` })
  }
})
