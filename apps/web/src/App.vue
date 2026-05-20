<template>
  <!-- 登录页 -->
  <div v-if="!isLoggedIn" class="login-page">
    <div class="login-box">
      <h1>督办通</h1>
      <p class="login-subtitle">核心工作跟进平台</p>
      <form @submit.prevent="login">
        <div class="form-group">
          <label>用户名</label>
          <input v-model="loginForm.username" type="text" placeholder="输入用户名" required />
        </div>
        <div class="form-group">
          <label>密码</label>
          <input v-model="loginForm.password" type="password" placeholder="输入密码" required />
        </div>
        <div v-if="loginError" class="login-error">{{ loginError }}</div>
        <button type="submit" class="btn-login" :disabled="logging">
          {{ logging ? '登录中...' : '登录' }}
        </button>
        <p class="login-hint">测试账号：admin / dubatong123</p>
      </form>
    </div>
  </div>

  <!-- 主应用 -->
  <div v-else class="app">
    <header class="header">
      <h1>📋 督办通</h1>
      <span class="subtitle">· 重要事项</span>
      <div class="header-right">
        <span class="user-info">👤 {{ currentUser?.username }}</span>
        <button class="btn-logout" @click="logout">退出</button>
        <button class="btn-new" @click="showCreateForm = true">+ 新建事项</button>
      </div>
    </header>
    <main>
      <div v-if="loading" class="loading">加载中...</div>
      <div v-else>
        <!-- 统计栏 -->
        <div class="stats-bar">
          <div class="stat"><span class="stat-value">{{ stats.总数 }}</span><span class="stat-label">总数</span></div>
          <div class="stat"><span class="stat-value">{{ stats.完成率 }}%</span><span class="stat-label">完成率</span></div>
          <div class="stat"><span class="stat-value warning">{{ stats.超时率 }}%</span><span class="stat-label">超时率</span></div>
          <div class="stat"><span class="stat-value">{{ stats.进行中 }}</span><span class="stat-label">进行中</span></div>
        </div>

        <!-- 筛选栏 -->
        <div class="filter-bar">
          <div class="filter-row">
            <div class="filter-item">
              <label>事项名称</label>
              <input v-model="filters.标题" type="text" placeholder="模糊搜索" @keyup.enter="applyFilters" />
            </div>
            <div class="filter-item">
              <label>负责人</label>
              <input v-model="filters.负责人" type="text" placeholder="负责人姓名" @keyup.enter="applyFilters" />
            </div>
            <div class="filter-item">
              <label>部门</label>
              <input v-model="filters.部门" type="text" placeholder="部门名称" @keyup.enter="applyFilters" />
            </div>
            <div class="filter-item">
              <label>紧急度</label>
              <select v-model="filters.紧急度">
                <option value="">全部</option>
                <option value="紧急">🔴 紧急</option>
                <option value="重要">🟠 重要</option>
                <option value="一般">🟢 一般</option>
              </select>
            </div>
            <div class="filter-item">
              <label>截止日期起</label>
              <input v-model="filters.截止日期开始" type="date" />
            </div>
            <div class="filter-item">
              <label>截止日期止</label>
              <input v-model="filters.截止日期结束" type="date" />
            </div>
            <div class="filter-actions">
              <button class="btn-filter" @click="applyFilters">🔍 筛选</button>
              <button class="btn-reset" @click="resetFilters">重置</button>
            </div>
          </div>
        </div>

        <!-- 预警汇总 -->
        <div v-if="warningSummary.total > 0" class="warning-summary">
          <span>⚠️ 当前有 <strong>{{ warningSummary.overdue }}</strong> 项逾期、<strong>{{ warningSummary.soon }}</strong> 项即将到期（≤2天）</span>
        </div>

        <!-- 看板视图 -->
        <div v-if="!listViewStatus" class="board">
          <div v-for="column in columns" :key="column.状态" class="column">
            <h3 class="column-title" @click="openListView(column.状态)" style="cursor:pointer" title="点击查看全部">
              {{ column.标题 }}
              <span class="count">{{ getColumnItems(column.状态).length }}</span>
              <span class="list-view-btn">↗</span>
            </h3>
            <draggable
              :list="getColumnItems(column.状态)"
              group="items"
              item-key="id"
              class="cards"
              :data-status="column.状态"
              ghost-class="card-ghost"
              drag-class="card-dragging"
              :animation="200"
              @end="onDragEnd"
            >
              <template #item="{ element }">
                <div
                  class="card"
                  :data-id="element.id"
                  :class="[getUrgencyClass(element.紧急度), getWarningClass(element)]"
                  @click="openDetail(element)"
                >
                  <div class="card-header">
                    <span class="urgency-tag" :class="element.紧急度">{{ element.紧急度 }}</span>
                    <span v-if="getWarningLabel(element)" class="warning-tag" :class="getWarningClass(element)">
                      {{ getWarningLabel(element) }}
                    </span>
                    <span class="source-tag">{{ element.来源 }}</span>
                  </div>
                  <h4 class="card-title">{{ element.标题 }}</h4>
                  <p class="card-desc" v-if="element.描述">{{ element.描述 }}</p>
                  <div class="card-meta">
                    <span>📅 {{ element.截止日期 || '无截止日期' }}</span>
                    <span>👤 {{ element.负责人 }}</span>
                    <span v-if="element.部门">🏢 {{ element.部门 }}</span>
                    <span v-if="element.质量评分 > 0">⭐ {{ element.质量评分 }}分</span>
                  </div>

                  <!-- 进行中：进度条 + 提交验收 -->
                  <div v-if="element.状态 === '进行中'" class="card-action">
                    <div class="progress-mini">
                      <div class="progress-mini-bar" :style="{ width: (element.进度 || 0) + '%' }"></div>
                      <span class="progress-mini-text">{{ element.进度 || 0 }}%</span>
                    </div>
                    <button class="btn-submit-review" @click.stop="submitForReview(element)" :disabled="actionLoading === element.id">
                      {{ actionLoading === element.id ? '提交中...' : '📮 提交验收' }}
                    </button>
                  </div>

                  <!-- 待验收：评分 + 审核 -->
                  <div v-else-if="element.状态 === '待验收'" class="review-panel">
                    <div class="star-input">
                      <button v-for="n in 5" :key="n" class="star-btn" :class="{ active: (reviewScores[element.id] || 0) >= n }" @click.stop="reviewScores[element.id] = n">★</button>
                      <span class="star-num">{{ reviewScores[element.id] || 0 }}分</span>
                    </div>
                    <div class="review-btns">
                      <button class="btn-pass" @click.stop="reviewItem(element, true)" :disabled="actionLoading === element.id">{{ actionLoading === element.id ? '...' : '✅ 通过' }}</button>
                      <button class="btn-reject" @click.stop="reviewItem(element, false)" :disabled="actionLoading === element.id">{{ actionLoading === element.id ? '...' : '❌ 驳回' }}</button>
                    </div>
                  </div>

                  <!-- 待分派/待处理/进行中：状态流转按钮 -->
                  <div v-if="['待分派','待处理','进行中'].includes(element.状态)" class="card-action card-next-action">
                    <button class="btn-next" @click.stop="advanceState(element)" :disabled="actionLoading === element.id">
                      {{ actionLoading === element.id ? '...' : getNextStateLabel(element.状态) }}
                    </button>
                    <button class="btn-edit-card" @click.stop="openDetail(element)">✏️ 详情</button>
                    <button class="btn-delete-card" @click.stop="deleteItem(element.id)">🗑️</button>
                  </div>
                  <!-- 待验收/已完成：只显示详情+删除 -->
                  <div v-else class="card-action card-next-action">
                    <button class="btn-edit-card" @click.stop="openDetail(element)">✏️ 详情</button>
                    <button class="btn-delete-card" @click.stop="deleteItem(element.id)">🗑️</button>
                  </div>
                </div>
              </template>
            </draggable>
          </div>
        </div>

        <!-- 分页控件（看板视图不展示，列表视图用专用的） -->
        <div v-if="false && totalItems > pageSize" class="pagination">
          <span class="pagination-info">共 {{ totalItems }} 条，当前 {{ currentPage }}/{{ Math.ceil(totalItems / pageSize) }} 页</span>
          <button class="btn-page" :disabled="currentPage <= 1" @click="loadData(currentPage - 1)">← 上一页</button>
          <button
            v-for="p in pageRange"
            :key="p"
            class="btn-page"
            :class="{ active: p === currentPage }"
            @click="loadData(p)"
          >{{ p }}</button>
          <button class="btn-page" :disabled="currentPage >= Math.ceil(totalItems / pageSize)" @click="loadData(currentPage + 1)">下一页 →</button>
        </div>
      </div>
    </main>

    <!-- ========== 状态列表视图 ========== -->
    <div v-if="listViewStatus" class="list-view">
      <div class="list-view-header">
        <button class="btn-back" @click="closeListView">← 返回看板</button>
        <h2>{{ getStatusLabel(listViewStatus) }} <span class="list-count">（共 {{ listItems.length }} 条）</span></h2>
      </div>

      <!-- 列表筛选栏 -->
      <div class="filter-bar">
        <div class="filter-row">
          <div class="filter-item">
            <label>事项名称</label>
            <input v-model="listFilters.标题" type="text" placeholder="模糊搜索" @keyup.enter="loadListData(1)" />
          </div>
          <div class="filter-item">
            <label>负责人</label>
            <input v-model="listFilters.负责人" type="text" placeholder="负责人" @keyup.enter="loadListData(1)" />
          </div>
          <div class="filter-item">
            <label>部门</label>
            <input v-model="listFilters.部门" type="text" placeholder="部门" @keyup.enter="loadListData(1)" />
          </div>
          <div class="filter-item">
            <label>紧急度</label>
            <select v-model="listFilters.紧急度" @change="loadListData(1)">
              <option value="">全部</option>
              <option value="紧急">🔴 紧急</option>
              <option value="重要">🟠 重要</option>
              <option value="一般">🟢 一般</option>
            </select>
          </div>
          <div class="filter-item">
            <label>截止日期起</label>
            <input v-model="listFilters.截止日期开始" type="date" @change="loadListData(1)" />
          </div>
          <div class="filter-item">
            <label>截止日期止</label>
            <input v-model="listFilters.截止日期结束" type="date" @change="loadListData(1)" />
          </div>
          <div class="filter-actions">
            <button class="btn-filter" @click="loadListData(1)">🔍 筛选</button>
            <button class="btn-reset" @click="resetListFilters">重置</button>
          </div>
        </div>
      </div>

      <!-- 列表 -->
      <div v-if="listLoading" class="loading">加载中...</div>
      <div v-else-if="listItems.length === 0" class="empty-state">该状态下暂无事项</div>
      <table v-else class="list-table">
        <thead>
          <tr>
            <th>紧急度</th>
            <th>事项名称</th>
            <th>负责人</th>
            <th>部门</th>
            <th>截止日期</th>
            <th>预警</th>
            <th>进度</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in listItems" :key="item.id" :class="getWarningClass(item)">
            <td><span class="urgency-tag" :class="item.紧急度">{{ item.紧急度 }}</span></td>
            <td class="cell-title">{{ item.标题 }}</td>
            <td>{{ item.负责人 }}</td>
            <td>{{ item.部门 || '—' }}</td>
            <td>{{ item.截止日期 || '—' }}</td>
            <td>{{ getWarningLabel(item) }}</td>
            <td>
              <div v-if="item.任务计划 && item.任务计划.length > 0" class="mini-progress-wrap">
                <div class="mini-progress">
                  <div class="mini-progress-bar" :style="{ width: item.进度 + '%' }"></div>
                </div>
                <span class="mini-progress-text">{{ item.进度 }}%</span>
              </div>
              <span v-else>{{ item.进度 || 0 }}%</span>
            </td>
            <td>{{ formatTime(item.创建时间) }}</td>
            <td>
              <div class="row-actions">
                <button class="btn-row-action" @click="openDetail(item)">详情</button>
                <button class="btn-row-action" @click="openEditForm(item)">编辑</button>
                <button v-if="item.状态 !== '已完成'" class="btn-row-action btn-advance" @click="advanceState(item)">→ {{ getNextStateLabel(item.状态) }}</button>
                <button class="btn-row-action btn-delete" @click="deleteItem(item.id)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 列表分页 -->
      <div v-if="listTotal > listPageSize" class="pagination">
        <span class="pagination-info">共 {{ listTotal }} 条，当前 {{ listPage }}/{{ Math.ceil(listTotal / listPageSize) }} 页</span>
        <button class="btn-page" :disabled="listPage <= 1" @click="loadListData(listPage - 1)">← 上一页</button>
        <button v-for="p in listPageRange" :key="p" class="btn-page" :class="{ active: p === listPage }" @click="loadListData(p)">{{ p }}</button>
        <button class="btn-page" :disabled="listPage >= Math.ceil(listTotal / listPageSize)" @click="loadListData(listPage + 1)">下一页 →</button>
      </div>
    </div>

    <!-- ========== 新建/编辑事项弹窗 ========== -->
    <div v-if="showCreateForm" class="modal-overlay" @click.self="closeCreateForm">
      <div class="modal modal-lg">
        <div class="modal-header">
          <h2>{{ editTarget ? '编辑事项' : '新建事项' }}</h2>
          <button class="btn-close" @click="closeCreateForm">✕</button>
        </div>
        <form @submit.prevent="createItem" class="modal-body">
          <div class="form-group">
            <label>标题 *</label>
            <input v-model="newItem.标题" type="text" required placeholder="输入事项标题" />
          </div>
          <div class="form-group">
            <label>描述 / 说明</label>
            <textarea v-model="newItem.描述" placeholder="事项详细描述或重要说明（可选）"></textarea>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>紧急度 *</label>
              <select v-model="newItem.紧急度" required>
                <option value="紧急">🔴 紧急</option>
                <option value="重要">🟠 重要</option>
                <option value="一般">🟢 一般</option>
              </select>
            </div>
            <div class="form-group">
              <label>截止日期</label>
              <input v-model="newItem.截止日期" type="date" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>负责人 *</label>
              <input v-model="newItem.负责人" type="text" required placeholder="负责人姓名" />
            </div>
            <div class="form-group">
              <label>部门</label>
              <input v-model="newItem.部门" type="text" placeholder="所属部门" />
            </div>
          </div>

          <!-- 任务计划 -->
          <div class="form-group">
            <label>📝 核心任务计划</label>
            <div class="task-list">
              <div v-for="(task, idx) in newItem.任务计划" :key="idx" class="task-item">
                <input v-model="task.内容" type="text" :placeholder="'任务 ' + (idx + 1) + ' 内容'" class="task-content" />
                <input v-model="task.截止日期" type="date" class="task-date" />
                <button type="button" class="btn-task-del" @click="removeTask(idx)">✕</button>
              </div>
            </div>
            <button type="button" class="btn-add-task" @click="addTask">+ 添加子任务</button>
          </div>

          <!-- 附件 -->
          <div class="form-group">
            <label>📎 附件（输入文件URL）</label>
            <div class="attach-list">
              <div v-for="(att, idx) in newItem.附件" :key="idx" class="attach-item">
                <input v-model="att.name" type="text" placeholder="文件名" class="attach-name" />
                <input v-model="att.url" type="text" placeholder="https://..." class="attach-url" />
                <button type="button" class="btn-task-del" @click="newItem.附件.splice(idx, 1)">✕</button>
              </div>
            </div>
            <button type="button" class="btn-add-task" @click="newItem.附件.push({ name: '', url: '' })">+ 添加附件</button>
          </div>

          <div class="form-actions">
            <button type="button" class="btn-cancel" @click="closeCreateForm">取消</button>
            <button type="submit" class="btn-submit" :disabled="creating">
              {{ creating ? '保存中...' : (editTarget ? '保存修改' : '创建') }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- ========== 事项详情弹窗 ========== -->
    <div v-if="showDetail" class="modal-overlay" @click.self="showDetail = false">
      <div class="modal modal-lg">
        <div class="modal-header">
          <h2>{{ detailItem?.标题 }}</h2>
          <div class="detail-badges">
            <span class="urgency-tag" :class="detailItem?.紧急度">{{ detailItem?.紧急度 }}</span>
            <span class="status-tag">{{ detailItem?.状态 }}</span>
            <span v-if="getWarningLabel(detailItem)" class="warning-tag" :class="getWarningClass(detailItem)">{{ getWarningLabel(detailItem) }}</span>
          </div>
          <button class="btn-close" @click="showDetail = false">✕</button>
        </div>
        <div class="modal-body detail-body">

          <!-- 基本信息 -->
          <div class="detail-section">
            <h3 class="section-title">📋 基本信息</h3>
            <div class="detail-grid">
              <div class="detail-field">
                <label>负责人</label>
                <input v-if="canEdit" v-model="detailItem.负责人" type="text" />
                <span v-else>{{ detailItem?.负责人 }}</span>
              </div>
              <div class="detail-field">
                <label>部门</label>
                <input v-if="canEdit" v-model="detailItem.部门" type="text" />
                <span v-else>{{ detailItem?.部门 || '—' }}</span>
              </div>
              <div class="detail-field">
                <label>截止日期</label>
                <input v-if="canEdit" v-model="detailItem.截止日期" type="date" />
                <span v-else>{{ detailItem?.截止日期 || '—' }}</span>
              </div>
              <div class="detail-field">
                <label>验收标准</label>
                <input v-if="canEdit" v-model="detailItem.验收标准" type="text" placeholder="填写验收标准" />
                <span v-else>{{ detailItem?.验收标准 || '—' }}</span>
              </div>
            </div>
            <div class="detail-field full-width">
              <label>描述</label>
              <textarea v-if="canEdit" v-model="detailItem.描述" placeholder="事项描述或重要说明"></textarea>
              <p v-else>{{ detailItem?.描述 || '—' }}</p>
            </div>
          </div>

          <!-- 任务计划（待分派/待处理/进行中） -->
          <div v-if="['待分派','待处理','进行中'].includes(detailItem?.状态 || '')" class="detail-section">
            <h3 class="section-title">📝 核心任务计划 <span class="task-progress-summary">{{ completedTaskCount }}/{{ detailItem?.任务计划?.length || 0 }} 已完成</span></h3>
            <div class="task-list-detail">
              <div
                v-for="(task, idx) in detailItem?.任务计划"
                :key="idx"
                class="task-row"
                :class="{ done: task.完成 }"
              >
                <input
                  type="checkbox"
                  :checked="task.完成"
                  @change="task.完成 = !task.完成; detailItem.进度 = calcProgress()"
                  :disabled="!canEdit"
                />
                <input
                  v-model="task.内容"
                  type="text"
                  :placeholder="'任务 ' + (idx + 1)"
                  :disabled="!canEdit"
                  class="task-content-input"
                />
                <input
                  v-model="task.截止日期"
                  type="date"
                  :disabled="!canEdit"
                  class="task-date-input"
                />
                <button v-if="canEdit" class="btn-task-del" @click="removeDetailTask(idx)">✕</button>
              </div>
            </div>
            <button v-if="canEdit" class="btn-add-task" @click="detailItem?.任务计划.push({ id: Date.now().toString(), 内容: '', 截止日期: '', 完成: false })">+ 添加子任务</button>
          </div>

          <!-- 进度（进行中） -->
          <div v-if="detailItem?.状态 === '进行中'" class="detail-section">
            <h3 class="section-title">📊 整体进度</h3>
            <div class="progress-block">
              <div class="progress-bar-wrap">
                <div class="progress-bar-fill" :style="{ width: (detailItem?.进度 || 0) + '%' }"></div>
              </div>
              <div class="progress-controls">
                <input
                  v-model.number="detailItem.进度"
                  type="range"
                  min="0" max="100"
                  class="progress-range"
                  @input="detailItem.进度 = Math.max(0, Math.min(100, detailItem.进度))"
                />
                <input
                  v-model.number="detailItem.进度"
                  type="number"
                  min="0" max="100"
                  class="progress-num"
                  @change="detailItem.进度 = Math.max(0, Math.min(100, detailItem.进度 || 0))"
                />
                <span>%</span>
              </div>
            </div>
          </div>

          <!-- 附件 -->
          <div v-if="detailItem?.附件?.length > 0" class="detail-section">
            <h3 class="section-title">📎 附件</h3>
            <div class="attach-list-detail">
              <a
                v-for="(att, idx) in detailItem?.附件"
                :key="idx"
                :href="att.url"
                target="_blank"
                class="attach-link"
              >📄 {{ att.name }}</a>
            </div>
          </div>

          <!-- 验收（待验收） -->
          <div v-if="detailItem?.状态 === '待验收'" class="detail-section review-section">
            <h3 class="section-title">✅ 验收评审</h3>
            <div class="review-criteria">
              <div v-for="(criterion, idx) in reviewCriteria" :key="idx" class="criterion-row">
                <div class="criterion-info">
                  <span class="criterion-name">{{ criterion.名称 }}</span>
                  <span class="criterion-weight">权重: {{ criterion.权重 }}%</span>
                </div>
                <div class="criterion-score">
                  <button
                    v-for="n in 5"
                    :key="n"
                    class="star-btn"
                    :class="{ active: (reviewForm.验收子项[idx]?.评分 || 0) >= n }"
                    @click="reviewForm.验收子项[idx].评分 = n"
                  >★</button>
                  <span class="star-num">{{ reviewForm.验收子项[idx]?.评分 || 0 }}分</span>
                </div>
              </div>
            </div>
            <!-- 综合评分 -->
            <div class="total-score">
              综合评分：<strong>{{ totalReviewScore }}</strong> / 5 分（权重后）
            </div>
            <div class="form-group">
              <label>📝 验收意见</label>
              <textarea v-model="reviewForm.验收意见" placeholder="填写验收意见（必填），说明通过/驳回原因或改进建议"></textarea>
            </div>
            <div class="review-action">
              <button class="btn-pass btn-lg" @click="submitReview(true)">{{ reviewing ? '...' : '✅ 通过验收' }}</button>
              <button class="btn-reject btn-lg" @click="submitReview(false)">{{ reviewing ? '...' : '❌ 驳回重做' }}</button>
            </div>
          </div>

          <!-- 验收结果（已完成） -->
          <div v-if="detailItem?.状态 === '已完成'" class="detail-section">
            <h3 class="section-title">🏆 验收结果</h3>
            <div class="result-summary">
              <div class="result-score">
                <span class="big-star">⭐</span>
                <span class="big-score">{{ detailItem?.质量评分 || 0 }}</span>
                <span class="big-score-label">综合评分 / 5</span>
              </div>
            </div>
            <div v-if="detailItem?.验收意见" class="review-opinion-box">
              <label>验收意见</label>
              <p>{{ detailItem?.验收意见 }}</p>
            </div>
            <div v-if="detailItem?.验收子项" class="review-sub-items">
              <div v-for="(sub, idx) in parsedReviewSubItems" :key="idx" class="sub-item-row">
                <span>{{ sub.名称 }}</span>
                <span>⭐ {{ sub.评分 }}分 <small>(权重{{ sub.权重 }}%)</small></span>
              </div>
            </div>
          </div>

          <!-- 全流程时间线（已完成） -->
          <div v-if="detailItem?.状态 === '已完成'" class="detail-section">
            <h3 class="section-title">📅 事项流程记录</h3>
            <div class="timeline">
              <div class="timeline-item">
                <span class="tl-dot done"></span>
                <span class="tl-label">创建时间</span>
                <span class="tl-time">{{ formatTime(detailItem?.创建时间) }}</span>
              </div>
              <div v-if="detailItem?.开始时间" class="timeline-item">
                <span class="tl-dot done"></span>
                <span class="tl-label">开始处理</span>
                <span class="tl-time">{{ formatTime(detailItem?.开始时间) }}</span>
              </div>
              <div v-if="detailItem?.验收开始时间" class="timeline-item">
                <span class="tl-dot done"></span>
                <span class="tl-label">提交验收</span>
                <span class="tl-time">{{ formatTime(detailItem?.验收开始时间) }}</span>
              </div>
              <div v-if="detailItem?.完成时间" class="timeline-item">
                <span class="tl-dot done"></span>
                <span class="tl-label">完成时间</span>
                <span class="tl-time">{{ formatTime(detailItem?.完成时间) }}</span>
              </div>
              <div class="timeline-item">
                <span class="tl-dot" :class="{ done: !!detailItem?.完成时间 }"></span>
                <span class="tl-label">当前状态</span>
                <span class="tl-time">{{ detailItem?.状态 }}</span>
              </div>
            </div>
          </div>

          <!-- 底部保存按钮（可编辑状态） -->
          <div v-if="canEdit" class="detail-footer">
            <button class="btn-cancel" @click="showDetail = false">取消</button>
            <button class="btn-submit" @click="saveDetail" :disabled="savingDetail">
              {{ savingDetail ? '保存中...' : '保存修改' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import axios from 'axios';
import draggable from 'vuedraggable';

const API = '/api/items';

// ===== 类型 =====
interface 事项 {
  id: string; 标题: string; 描述?: string; 紧急度: string;
  状态: string; 负责人: string; 截止日期?: string;
  任务计划: 任务子项[]; 进度: number; 验收标准?: string;
  来源: string; 部门?: string; 附件: 附件[];
  质量评分: number; 验收意见?: string; 验收子项?: string;
  开始时间?: string; 验收开始时间?: string; 完成时间?: string;
  创建时间: string;
}
interface 附件 { name: string; url: string; }
interface 任务子项 { id: string; 内容: string; 截止日期?: string; 完成: boolean; }
interface 验收子项 { 名称: string; 权重: number; 评分: number; 备注?: string; }

// ===== Auth =====
const isLoggedIn = ref(false);
const currentUser = ref<any>(null);
const logging = ref(false);
const loginError = ref('');
const loginForm = ref({ username: '', password: '' });

// ===== App State =====
const items = ref<事项[]>([]);
const stats = ref({ 总数:0, 已完成:0, 进行中:0, 超时数:0, 完成率:0, 超时率:0 });
const loading = ref(true);
const actionLoading = ref<string | null>(null);
const reviewScores = ref<Record<string, number>>({});
const currentPage = ref(1);
const totalItems = ref(0);
const pageSize = ref(50);
const listViewStatus = ref<string | null>(null);
const listItems = ref<事项[]>([]);
const listLoading = ref(false);
const listPage = ref(1);
const listTotal = ref(0);
const listPageSize = ref(20);
const listFilters = ref({ 标题: '', 负责人: '', 部门: '', 紧急度: '', 截止日期开始: '', 截止日期结束: '' });

// ===== 筛选 =====
const filters = ref({
  标题: '', 负责人: '', 部门: '',
  紧急度: '', 截止日期开始: '', 截止日期结束: '',
});

// ===== 新建/编辑表单 =====
const showCreateForm = ref(false);
const editTarget = ref<事项 | null>(null);
const creating = ref(false);
const newItem = ref({
  标题: '', 描述: '', 紧急度: '重要' as string,
  负责人: '', 部门: '', 截止日期: '',
  任务计划: [] as 任务子项[], 附件: [] as 附件[],
});

// ===== 详情弹窗 =====
const showDetail = ref(false);
const detailItem = ref<事项 | null>(null);
const savingDetail = ref(false);
const reviewForm = ref({ 验收意见: '', 验收子项: [] as 验收子项[] });
const reviewing = ref(false);

// 默认验收维度（可扩展）
const reviewCriteria: 验收子项[] = [
  { 名称: '按时完成率', 权重: 30, 评分: 0 },
  { 名称: '工作质量', 权重: 40, 评分: 0 },
  { 名称: '沟通协作', 权重: 15, 评分: 0 },
  { 名称: '文档规范', 权重: 15, 评分: 0 },
];

const totalReviewScore = computed(() => {
  let total = 0;
  for (const c of reviewCriteria) {
    const score = reviewForm.value.验收子项[idx]?.评分 || 0;
    total += (score / 5) * c.权重;
  }
  return (total / 100 * 5).toFixed(1);
});

const parsedReviewSubItems = computed(() => {
  if (!detailItem.value?.验收子项) return [];
  try { return JSON.parse(detailItem.value.验收子项); } catch { return []; }
});

const canEdit = computed(() => {
  const s = detailItem.value?.状态;
  return s === '待分派' || s === '待处理' || s === '进行中';
});

const completedTaskCount = computed(() => {
  return detailItem.value?.任务计划?.filter((t: 任务子项) => t.完成).length || 0;
});

// ===== 看板列 =====
const columns = [
  { 状态: '待分派', 标题: '待分派' },
  { 状态: '待处理', 标题: '待处理' },
  { 状态: '进行中', 标题: '进行中' },
  { 状态: '待验收', 标题: '待验收' },
  { 状态: '已完成', 标题: '已完成' },
];

// ===== 登录 =====
async function login() {
  loginError.value = '';
  logging.value = true;
  try {
    const res = await axios.post('/api/auth/login', {
      username: loginForm.value.username,
      password: loginForm.value.password,
    });
    localStorage.setItem('token', res.data.access_token);
    localStorage.setItem('user', JSON.stringify(res.data.user));
    currentUser.value = res.data.user;
    isLoggedIn.value = true;
    await loadData();
  } catch (e: any) {
    loginError.value = e.response?.data?.message || '登录失败';
  } finally {
    logging.value = false;
  }
}
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  isLoggedIn.value = false;
  currentUser.value = null;
  items.value = [];
}

// ===== 详情弹窗 =====
function openDetail(item: 事项) {
  // 深拷贝，避免直接修改看板数据
  detailItem.value = JSON.parse(JSON.stringify(item));
  if (!detailItem.value.任务计划) detailItem.value.任务计划 = [];
  if (!detailItem.value.附件) detailItem.value.附件 = [];

  // 初始化验收表单
  reviewForm.value = {
    验收意见: '',
    验收子项: reviewCriteria.map(c => ({ 名称: c.名称, 权重: c.权重, 评分: 0 })),
  };
  showDetail.value = true;
}

function openEditForm(item: 事项) {
  newItem.value = {
    标题: item.标题 || '',
    描述: item.描述 || '',
    紧急度: item.紧急度 || '重要',
    负责人: item.负责人 || '',
    部门: item.部门 || '',
    截止日期: item.截止日期 || '',
    任务计划: parseJson(item.任务计划, []),
    附件: parseJson(item.附件, []),
  };
  editTarget.value = item;
  showCreateForm.value = true;
}

function calcProgress(): number {
  if (!detailItem.value?.任务计划 || detailItem.value.任务计划.length === 0) return detailItem.value?.进度 || 0;
  const done = detailItem.value.任务计划.filter((t: 任务子项) => t.完成).length;
  return Math.round((done / detailItem.value.任务计划.length) * 100);
}

async function saveDetail() {
  if (!detailItem.value) return;
  savingDetail.value = true;
  try {
    // 自动根据任务计划计算进度
    if (detailItem.value.状态 === '进行中' && detailItem.value.任务计划?.length > 0) {
      detailItem.value.进度 = calcProgress();
    }
    const payload: any = {
      标题: detailItem.value.标题,
      描述: detailItem.value.描述,
      紧急度: detailItem.value.紧急度,
      负责人: detailItem.value.负责人,
      部门: detailItem.value.部门,
      截止日期: detailItem.value.截止日期,
      验收标准: detailItem.value.验收标准,
      任务计划: JSON.stringify(detailItem.value.任务计划),
      进度: detailItem.value.进度,
      附件: JSON.stringify(detailItem.value.附件),
    };
    await axios.patch(`${API}/${detailItem.value.id}`, payload);
    showDetail.value = false;
    await loadData();
  } catch (e: any) {
    alert('保存失败：' + (e.response?.data?.message || e.message));
  } finally {
    savingDetail.value = false;
  }
}

async function submitReview(通过: boolean) {
  if (!detailItem.value) return;
  if (!reviewForm.value.验收意见.trim()) {
    alert('请填写验收意见');
    return;
  }
  reviewing.value = true;
  try {
    const 验收子项Filtered = reviewForm.value.验收子项.filter(s => s.评分 > 0);
    const payload: any = {
      通过,
      验收意见: reviewForm.value.验收意见,
      验收子项: JSON.stringify(验收子项Filtered),
    };
    if (通过) {
      payload.质量评分 = Math.round(parseFloat(totalReviewScore.value));
    }
    await axios.post(`${API}/${detailItem.value.id}/review`, payload);
    showDetail.value = false;
    await loadData();
  } catch (e: any) {
    alert('审核失败：' + (e.response?.data?.message || e.message));
  } finally {
    reviewing.value = false;
  }
}

// ===== 提交验收（卡片快捷按钮） =====
async function submitForReview(item: 事项) {
  actionLoading.value = item.id;
  try {
    await axios.post(`${API}/${item.id}/submit`);
    await loadData();
  } catch (e: any) {
    alert('提交失败：' + (e.response?.data?.message || e.message));
  } finally {
    actionLoading.value = null;
  }
}

// ===== 审核（卡片快捷评分） =====
async function reviewItem(item: 事项, 通过: boolean) {
  actionLoading.value = item.id;
  try {
    const payload: any = { 通过 };
    if (通过) payload.质量评分 = reviewScores.value[item.id] || 3;
    await axios.post(`${API}/${item.id}/review`, payload);
    delete reviewScores.value[item.id];
    await loadData();
  } catch (e: any) {
    alert('审核失败：' + (e.response?.data?.message || e.message));
  } finally {
    actionLoading.value = null;
  }
}

// ===== 拖拽 =====
async function onDragEnd(evt: any) {
  const { item, to, from } = evt;
  const cardEl = item as HTMLElement;
  const itemId = cardEl.dataset.id;
  if (!itemId) return;
  const targetStatus = (to as HTMLElement).dataset.status;
  const sourceStatus = (from as HTMLElement).dataset.status;
  if (!targetStatus || !sourceStatus) return;
  if (targetStatus === sourceStatus) return;
  const movedItem = items.value.find(i => i.id === itemId);
  if (!movedItem) return;
  // 只允许正向状态流转：待分派→待处理→进行中→待验收→已完成
  const allowedNext = nextStateMap[movedItem.状态];
  if (targetStatus !== allowedNext) {
    // 非正向流转，静默撤回
    await loadData();
    return;
  }
  try {
    await axios.patch(`${API}/${itemId}`, { 状态: targetStatus });
    movedItem.状态 = targetStatus;
    await refreshStats();
  } catch {
    await loadData();
  }
}

async function refreshStats() {
  try { stats.value = (await axios.get(`${API}/stats`)).data; } catch {}
}

// ===== 数据加载 =====
async function loadData(page = 1) {
  loading.value = true;
  currentPage.value = page;
  try {
    const params: Record<string, string> = { page: String(page), pageSize: String(pageSize.value) };
    if (filters.value.标题) params.标题 = filters.value.标题;
    if (filters.value.负责人) params.负责人 = filters.value.负责人;
    if (filters.value.部门) params.部门 = filters.value.部门;
    if (filters.value.紧急度) params.紧急度 = filters.value.紧急度;
    if (filters.value.截止日期开始) params.截止日期开始 = filters.value.截止日期开始;
    if (filters.value.截止日期结束) params.截止日期结束 = filters.value.截止日期结束;
    const [ir, sr] = await Promise.all([
      axios.get(API, { params }),
      axios.get(`${API}/stats`),
    ]);
    const result = ir.data as { data: 事项[]; total: number; page: number; pageSize: number };
    const newItems = result.data.map((item: 事项) => ({
      ...item,
      任务计划: parseJson(item.任务计划, []),
      附件: parseJson(item.附件, []),
    }));
    // 原地替换，保留 items.value 数组引用，避免 vuedraggable 状态丢失
    items.value.splice(0, items.value.length, ...newItems);
    totalItems.value = result.total;
    stats.value = sr.data;
  } catch (e) {
    console.error('加载失败', e);
  } finally {
    loading.value = false;
  }
}

function parseJson<T>(val: any, fallback: T): T {
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch { return fallback; }
  }
  return val || fallback;
}

async function applyFilters() { await loadData(1); }
async function resetFilters() {
  filters.value = { 标题: '', 负责人: '', 部门: '', 紧急度: '', 截止日期开始: '', 截止日期结束: '' };
  await loadData(1);
}

// ===== 新建/编辑 =====
function addTask() {
  newItem.value.任务计划.push({ id: Date.now().toString(), 内容: '', 截止日期: '', 完成: false });
}
function removeTask(idx: number) { newItem.value.任务计划.splice(idx, 1); }
function removeDetailTask(idx: number) { detailItem.value?.任务计划?.splice(idx, 1); }

function closeCreateForm() {
  showCreateForm.value = false;
  editTarget.value = null;
  newItem.value = { 标题:'', 描述:'', 紧急度:'重要', 负责人:'', 部门:'', 截止日期:'', 任务计划:[], 附件:[] };
}

async function createItem() {
  creating.value = true;
  try {
    const payload: any = {
      标题: newItem.value.标题,
      紧急度: newItem.value.紧急度,
      负责人: newItem.value.负责人,
    };
    if (newItem.value.描述) payload.描述 = newItem.value.描述;
    if (newItem.value.部门) payload.部门 = newItem.value.部门;
    if (newItem.value.截止日期) payload.截止日期 = newItem.value.截止日期;
    if (newItem.value.任务计划.length > 0) payload.任务计划 = JSON.stringify(newItem.value.任务计划);
    if (newItem.value.附件.some((a: 附件) => a.name && a.url)) payload.附件 = JSON.stringify(newItem.value.附件.filter((a: 附件) => a.name && a.url));

    if (editTarget.value) {
      await axios.patch(`${API}/${editTarget.value.id}`, payload);
    } else {
      await axios.post(API, payload);
    }
    closeCreateForm();
    await loadData();
    if (listViewStatus.value) await loadListData(listPage.value);
  } catch (e: any) {
    alert((editTarget.value ? '更新' : '创建') + '失败：' + (e.response?.data?.message || e.message));
  } finally {
    creating.value = false;
  }
}

// ===== 状态流转 =====
const nextStateMap: Record<string, string> = {
  '待分派': '待处理',
  '待处理': '进行中',
  '进行中': '待验收',
};
const nextLabelMap: Record<string, string> = {
  '待分派': '→ 分派给负责人',
  '待处理': '→ 开始处理',
  '已完成': '✓ 已完成',
};

function getNextStateLabel(status: string): string {
  return nextLabelMap[status] || '→ 下一步';
}

async function advanceState(item: 事项) {
  const next = nextStateMap[item.状态];
  if (!next) return;
  actionLoading.value = item.id;
  try {
    await axios.patch(`${API}/${item.id}`, { 状态: next });
    await loadData();
  } catch (e: any) {
    alert('操作失败：' + (e.response?.data?.message || e.message));
  } finally {
    actionLoading.value = null;
  }
}

async function deleteItem(id: number) {
  if (!confirm('确定删除该事项吗？此操作不可恢复。')) return;
  try {
    await axios.delete(`${API}/${id}`);
    await loadData();
    if (listViewStatus.value) await loadListData(listPage.value);
  } catch (e: any) {
    alert('删除失败：' + (e.response?.data?.message || e.message));
  }
}

// ===== 状态列表视图 =====
function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    '待分派': '待分派', '待处理': '待处理',
    '进行中': '进行中', '待验收': '待验收', '已完成': '已完成',
  };
  return map[status] || status;
}

async function openListView(status: string) {
  listViewStatus.value = status;
  listFilters.value = { 标题: '', 负责人: '', 部门: '', 紧急度: '', 截止日期开始: '', 截止日期结束: '' };
  await loadListData(1);
}

function closeListView() {
  listViewStatus.value = null;
}

async function loadListData(page = 1) {
  listLoading.value = true;
  listPage.value = page;
  try {
    const params: Record<string, string> = {
      状态: listViewStatus.value || '',
      page: String(page),
      pageSize: String(listPageSize.value),
    };
    if (listFilters.value.标题) params.标题 = listFilters.value.标题;
    if (listFilters.value.负责人) params.负责人 = listFilters.value.负责人;
    if (listFilters.value.部门) params.部门 = listFilters.value.部门;
    if (listFilters.value.紧急度) params.紧急度 = listFilters.value.紧急度;
    if (listFilters.value.截止日期开始) params.截止日期开始 = listFilters.value.截止日期开始;
    if (listFilters.value.截止日期结束) params.截止日期结束 = listFilters.value.截止日期结束;
    const res = await axios.get(API, { params }) as any;
    const result = res.data as { data: 事项[]; total: number };
    listItems.value = result.data.map((item: 事项) => ({
      ...item,
      任务计划: parseJson(item.任务计划, []),
      附件: parseJson(item.附件, []),
    }));
    listTotal.value = result.total;
  } catch (e) {
    console.error('列表加载失败', e);
  } finally {
    listLoading.value = false;
  }
}

function resetListFilters() {
  listFilters.value = { 标题: '', 负责人: '', 部门: '', 紧急度: '', 截止日期开始: '', 截止日期结束: '' };
  loadListData(1);
}

const listPageRange = computed(() => {
  const total = Math.ceil(listTotal.value / listPageSize.value);
  const cur = listPage.value;
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: number[] = [];
  if (cur > 1) pages.push(1);
  if (cur > 2) pages.push(cur - 1);
  pages.push(cur);
  if (cur < total - 1) pages.push(cur + 1);
  if (cur < total) pages.push(total);
  return pages;
});

// ===== 看板工具 =====
// 用 computed 缓存各列数组，避免每次返回新引用导致 vuedraggable 内部状态丢失
const columnItemsCache = computed(() => {
  const grouped: Record<string, typeof items.value> = {};
  for (const item of items.value) {
    const s = item.状态;
    if (!grouped[s]) grouped[s] = [];
    grouped[s].push(item);
  }
  return grouped;
});
function getColumnItems(status: string) {
  return columnItemsCache.value[status] || [];
}
function getUrgencyClass(u: string) {
  return { 'urgency-紧急': u === '紧急', 'urgency-重要': u === '重要', 'urgency-一般': u === '一般' };
}
function getWarningLevel(item: 事项): string | null {
  if (item.状态 === '已完成' || !item.截止日期) return null;
  const diff = new Date(item.截止日期).getTime() - Date.now();
  if (diff < 0) return 'red';
  if (diff < 2 * 86400000) return 'yellow';
  return 'green';
}
function getWarningClass(item: 事项): string {
  const l = getWarningLevel(item);
  return l ? { red: 'warning-red', yellow: 'warning-yellow', green: 'warning-green' }[l] : '';
}
function getWarningLabel(item: 事项): string {
  const l = getWarningLevel(item);
  return l ? { red: '🔴 逾期', yellow: '🟡 即将到期', green: '🟢 正常' }[l] : '';
}
function formatTime(ts?: string): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' });
}

const totalPages = computed(() => Math.ceil(totalItems.value / pageSize.value));
const pageRange = computed(() => {
  const total = totalPages.value;
  const cur = currentPage.value;
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: number[] = [];
  if (cur > 1) pages.push(1);
  if (cur > 2) pages.push(cur - 1);
  pages.push(cur);
  if (cur < total - 1) pages.push(cur + 1);
  if (cur < total) pages.push(total);
  return pages;
});

const warningSummary = computed(() => {
  let overdue = 0, soon = 0;
  for (const item of items.value) {
    const l = getWarningLevel(item);
    if (l === 'red') overdue++;
    if (l === 'yellow') soon++;
  }
  return { overdue, soon, total: overdue + soon };
});

onMounted(() => {
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  if (token && userStr) {
    currentUser.value = JSON.parse(userStr);
    isLoggedIn.value = true;
    loadData();
  }
});
</script>

<style scoped>
/* 登录页 */
.login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #1976d2, #1565c0); }
.login-box { background: white; border-radius: 12px; padding: 2.5rem; width: 360px; box-shadow: 0 8px 32px rgba(0,0,0,0.2); }
.login-box h1 { text-align: center; color: #1976d2; margin-bottom: 0.25rem; font-size: 1.8rem; }
.login-subtitle { text-align: center; color: #888; font-size: 0.85rem; margin-bottom: 1.5rem; }
.form-group { margin-bottom: 1rem; }
.form-group label { display: block; font-size: 0.85rem; color: #666; margin-bottom: 0.25rem; }
.form-group input, .form-group textarea, .form-group select { width: 100%; padding: 0.6rem; border: 1px solid #ddd; border-radius: 6px; font-size: 0.95rem; box-sizing: border-box; font-family: inherit; }
.login-error { background: #fce4ec; color: #c62828; padding: 0.5rem; border-radius: 4px; font-size: 0.85rem; margin-bottom: 1rem; text-align: center; }
.btn-login { width: 100%; background: #1976d2; color: white; border: none; padding: 0.7rem; border-radius: 6px; font-size: 1rem; font-weight: bold; cursor: pointer; }
.btn-login:hover { background: #1565c0; }
.btn-login:disabled { background: #90caf9; cursor: not-allowed; }
.login-hint { text-align: center; font-size: 0.75rem; color: #888; margin-top: 1rem; }

/* 主应用 */
.app { min-height: 100vh; background: #f5f7fa; }
.header { background: #1976d2; color: white; padding: 1rem 2rem; display: flex; align-items: center; gap: 0.75rem; }
.header h1 { font-size: 1.5rem; }
.subtitle { opacity: 0.8; font-size: 0.9rem; }
.header-right { margin-left: auto; display: flex; align-items: center; gap: 0.75rem; }
.user-info { font-size: 0.85rem; opacity: 0.9; }
.btn-logout { background: rgba(255,255,255,0.2); color: white; border: 1px solid rgba(255,255,255,0.4); padding: 0.3rem 0.75rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
.loading { text-align: center; padding: 3rem; color: #666; }
.stats-bar { display: flex; gap: 1rem; padding: 1rem 2rem; background: white; border-bottom: 1px solid #eee; }
.stat { display: flex; flex-direction: column; align-items: center; min-width: 80px; }
.stat-value { font-size: 1.5rem; font-weight: bold; color: #1976d2; }
.stat-value.warning { color: #f44336; }
.stat-label { font-size: 0.75rem; color: #888; }

/* 筛选栏 */
.filter-bar { background: #fff; border-bottom: 1px solid #eee; padding: 0.75rem 2rem; }
.filter-row { display: flex; gap: 0.75rem; align-items: flex-end; flex-wrap: wrap; }
.filter-item { display: flex; flex-direction: column; gap: 2px; }
.filter-item label { font-size: 0.75rem; color: #888; }
.filter-item input, .filter-item select { padding: 0.35rem 0.5rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; min-width: 110px; }
.filter-actions { display: flex; gap: 0.5rem; margin-left: 0.5rem; }
.btn-filter { background: #1976d2; color: white; border: none; padding: 0.35rem 0.75rem; border-radius: 4px; cursor: pointer; font-size: 0.85rem; }
.btn-reset { background: #f5f5f5; color: #666; border: 1px solid #ddd; padding: 0.35rem 0.75rem; border-radius: 4px; cursor: pointer; font-size: 0.85rem; }
.warning-summary { background: #fff8e1; border-bottom: 1px solid #ffe082; padding: 0.5rem 2rem; font-size: 0.85rem; color: #f57c00; }

/* 看板 */
.board { display: flex; gap: 1rem; padding: 1rem 2rem 2rem; overflow-x: auto; }
.column { flex: 1; min-width: 240px; background: #f0f2f5; border-radius: 8px; padding: 0.75rem; }
.column-title { font-size: 0.9rem; color: #333; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.5rem; transition: color 0.2s; }
.column-title:hover { color: #1976d2; }
.count { background: #1976d2; color: white; border-radius: 10px; padding: 0 6px; font-size: 0.75rem; }
.list-view-btn { font-size: 0.8rem; opacity: 0; margin-left: auto; transition: opacity 0.2s; }
.column-title:hover .list-view-btn { opacity: 1; }
.cards { display: flex; flex-direction: column; gap: 0.5rem; min-height: 60px; }
.card-ghost { opacity: 0.4; background: #bbdefb; border: 2px dashed #1976d2; }
.card-dragging { opacity: 0.9; transform: rotate(2deg); box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
.card { background: white; border-radius: 6px; padding: 0.75rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); cursor: pointer; }
.card:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
.card.urgency-紧急 { border-left: 3px solid #f44336; }
.card.urgency-重要 { border-left: 3px solid #ff9800; }
.card.urgency-一般 { border-left: 3px solid #4caf50; }
.card.warning-red { background: #fff5f5; }
.card.warning-yellow { background: #fffbf0; }
.card.warning-green { background: #f5fff5; }
.card-header { display: flex; gap: 0.5rem; margin-bottom: 0.5rem; flex-wrap: wrap; }
.urgency-tag { font-size: 0.7rem; padding: 1px 6px; border-radius: 3px; color: white; }
.urgency-紧急 .urgency-tag { background: #f44336; }
.urgency-重要 .urgency-tag { background: #ff9800; }
.urgency-一般 .urgency-tag { background: #4caf50; }
.warning-tag { font-size: 0.7rem; padding: 1px 6px; border-radius: 3px; font-weight: bold; }
.warning-tag.warning-red { background: #f44336; color: white; }
.warning-tag.warning-yellow { background: #ffc107; color: #333; }
.warning-tag.warning-green { background: #4caf50; color: white; }
.source-tag { font-size: 0.7rem; color: #888; background: #f5f5f5; padding: 1px 6px; border-radius: 3px; }
.card-title { font-size: 0.9rem; margin-bottom: 0.25rem; font-weight: 500; }
.card-desc { font-size: 0.8rem; color: #666; margin-bottom: 0.5rem; }
.card-meta { font-size: 0.75rem; color: #888; display: flex; flex-direction: column; gap: 2px; }

/* 卡片内快捷操作 */
.card-action { margin-top: 0.5rem; border-top: 1px solid #eee; padding-top: 0.5rem; }
.card-next-action { display: flex; gap: 0.4rem; }
.btn-next { flex: 1; background: #1976d2; color: white; border: none; padding: 0.4rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; font-weight: bold; }
.btn-next:hover { background: #1565c0; }
.btn-next:disabled { background: #90caf9; cursor: not-allowed; }
.btn-edit-card { flex: 1; background: #f5f5f5; color: #666; border: 1px solid #ddd; padding: 0.4rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
.btn-edit-card:hover { background: #e0e0e0; }
.btn-delete-card { background: #f5f5f5; color: #999; border: 1px solid #ddd; padding: 0.4rem 0.5rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
.btn-delete-card:hover { background: #ffebee; color: #d32f2f; border-color: #d32f2f; }
.progress-mini { position: relative; height: 6px; background: #e0e0e0; border-radius: 3px; margin-bottom: 0.4rem; }
.progress-mini-bar { height: 100%; background: #1976d2; border-radius: 3px; transition: width 0.3s; }
.progress-mini-text { position: absolute; right: 0; top: -14px; font-size: 0.7rem; color: #1976d2; font-weight: bold; }
.btn-submit-review, .btn-quick-action { width: 100%; padding: 0.4rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; font-weight: bold; border: none; }
.btn-submit-review { background: #e3f2fd; color: #1976d2; border: 1px solid #bbdefb; }
.btn-submit-review:hover { background: #bbdefb; }
.btn-submit-review:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-quick-action { background: #fff3e0; color: #e65100; border: 1px solid #ffcc80; }
.btn-quick-action:hover { background: #ffe0b2; }
.review-panel { margin-top: 0.5rem; border-top: 1px solid #eee; padding-top: 0.5rem; }
.star-input { display: flex; align-items: center; gap: 2px; margin-bottom: 0.4rem; }
.star-label { font-size: 0.75rem; color: #666; margin-right: 4px; }
.star-btn { background: none; border: none; font-size: 1rem; color: #ddd; cursor: pointer; padding: 0 1px; line-height: 1; }
.star-btn.active { color: #f9a825; }
.star-num { font-size: 0.75rem; color: #f9a825; font-weight: bold; margin-left: 4px; }
.review-btns { display: flex; gap: 0.4rem; }
.btn-pass, .btn-reject { flex: 1; padding: 0.35rem; border-radius: 4px; border: none; cursor: pointer; font-size: 0.8rem; font-weight: bold; }
.btn-pass { background: #e8f5e9; color: #2e7d32; border: 1px solid #a5d6a7; }
.btn-reject { background: #fce4ec; color: #c62828; border: 1px solid #f48fb1; }
.btn-pass:disabled, .btn-reject:disabled { opacity: 0.6; cursor: not-allowed; }

/* 新建按钮 */
.btn-new { background: white; color: #1976d2; border: none; padding: 0.5rem 1rem; border-radius: 4px; font-weight: bold; cursor: pointer; }
.btn-new:hover { background: #e3f2fd; }

/* 弹窗 */
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal { background: white; border-radius: 8px; padding: 1.5rem; width: 90%; max-width: 560px; max-height: 90vh; overflow-y: auto; box-sizing: border-box; }
.modal-lg { max-width: 720px; }
.modal-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; }
.modal-header h2 { margin: 0; color: #333; flex: 1; }
.detail-badges { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
.status-tag { background: #e3f2fd; color: #1976d2; font-size: 0.75rem; padding: 2px 8px; border-radius: 3px; }
.btn-close { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #999; padding: 0 0.25rem; }
.btn-close:hover { color: #333; }
.modal-body { max-height: 70vh; overflow-y: auto; }
.form-row { display: flex; gap: 1rem; }
.form-row .form-group { flex: 1; }
.form-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; }
.btn-cancel { background: #f5f5f5; color: #666; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }
.btn-submit { background: #1976d2; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }
.btn-submit:disabled { background: #90caf9; cursor: not-allowed; }

/* 任务计划 */
.task-list, .task-list-detail { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.5rem; }
.task-item, .task-row { display: flex; gap: 0.5rem; align-items: center; }
.task-content { flex: 1; padding: 0.4rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.task-date { width: 130px; padding: 0.4rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.task-row input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; }
.task-row.done .task-content-input { text-decoration: line-through; color: #aaa; }
.task-content-input { flex: 1; padding: 0.35rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.task-date-input { width: 130px; padding: 0.35rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.btn-task-del { background: #ffebee; color: #c62828; border: none; width: 24px; height: 24px; border-radius: 50%; cursor: pointer; font-size: 0.75rem; flex-shrink: 0; }
.btn-task-del:hover { background: #ffcdd2; }
.btn-add-task { background: none; border: 1px dashed #bbb; color: #666; padding: 0.4rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; width: 100%; }
.btn-add-task:hover { border-color: #1976d2; color: #1976d2; }
.task-progress-summary { font-size: 0.75rem; color: #888; font-weight: normal; margin-left: 0.5rem; }

/* 附件 */
.attach-list { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.5rem; }
.attach-item { display: flex; gap: 0.5rem; align-items: center; }
.attach-name { width: 120px; padding: 0.4rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.attach-url { flex: 1; padding: 0.4rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; }
.attach-list-detail { display: flex; flex-direction: column; gap: 0.4rem; }
.attach-link { color: #1976d2; font-size: 0.85rem; text-decoration: none; display: flex; align-items: center; gap: 0.4rem; }
.attach-link:hover { text-decoration: underline; }

/* 详情弹窗 */
.detail-section { margin-bottom: 1.5rem; padding-bottom: 1.5rem; border-bottom: 1px solid #eee; }
.detail-section:last-child { border-bottom: none; }
.section-title { font-size: 0.95rem; color: #333; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.5rem; font-weight: 600; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 0.75rem; }
.detail-field { display: flex; flex-direction: column; gap: 4px; }
.detail-field.full-width { grid-column: 1 / -1; }
.detail-field label { font-size: 0.75rem; color: #888; font-weight: 500; }
.detail-field input, .detail-field textarea { padding: 0.45rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; font-family: inherit; }
.detail-field p { margin: 0; font-size: 0.85rem; color: #333; }
.detail-field textarea { resize: vertical; min-height: 60px; }

/* 进度 */
.progress-block { display: flex; flex-direction: column; gap: 0.5rem; }
.progress-bar-wrap { height: 12px; background: #e0e0e0; border-radius: 6px; overflow: hidden; }
.progress-bar-fill { height: 100%; background: linear-gradient(90deg, #1976d2, #42a5f5); border-radius: 6px; transition: width 0.3s; }
.progress-controls { display: flex; align-items: center; gap: 0.5rem; }
.progress-range { flex: 1; cursor: pointer; accent-color: #1976d2; }
.progress-num { width: 50px; padding: 0.25rem; border: 1px solid #ddd; border-radius: 4px; font-size: 0.85rem; text-align: center; }

/* 验收评审 */
.review-criteria { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1rem; }
.criterion-row { display: flex; align-items: center; justify-content: space-between; padding: 0.5rem; background: #f5f7fa; border-radius: 6px; }
.criterion-info { display: flex; flex-direction: column; gap: 2px; }
.criterion-name { font-size: 0.9rem; font-weight: 500; }
.criterion-weight { font-size: 0.75rem; color: #888; }
.criterion-score { display: flex; align-items: center; gap: 2px; }
.total-score { text-align: right; font-size: 0.9rem; color: #333; margin-bottom: 1rem; padding: 0.5rem; background: #e8f5e9; border-radius: 4px; }
.total-score strong { color: #2e7d32; font-size: 1.1rem; }
.review-action { display: flex; gap: 0.75rem; margin-top: 0.75rem; }
.btn-lg { flex: 1; padding: 0.6rem; font-size: 0.9rem; border-radius: 6px; border: none; cursor: pointer; font-weight: bold; }
.btn-pass.btn-lg { background: #e8f5e9; color: #2e7d32; border: 1px solid #a5d6a7; }
.btn-reject.btn-lg { background: #fce4ec; color: #c62828; border: 1px solid #f48fb1; }

/* 已完成结果 */
.result-summary { display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem; }
.result-score { display: flex; align-items: baseline; gap: 0.5rem; background: #fff8e1; padding: 0.75rem 1rem; border-radius: 8px; flex: 1; }
.big-star { font-size: 1.5rem; }
.big-score { font-size: 2.5rem; font-weight: bold; color: #f9a825; }
.big-score-label { font-size: 0.85rem; color: #888; }
.review-opinion-box { background: #f5f7fa; padding: 0.75rem; border-radius: 6px; margin-bottom: 1rem; }
.review-opinion-box label { font-size: 0.75rem; color: #888; font-weight: 500; display: block; margin-bottom: 0.25rem; }
.review-opinion-box p { margin: 0; font-size: 0.85rem; color: #333; }
.review-sub-items { display: flex; flex-direction: column; gap: 0.4rem; }
.sub-item-row { display: flex; justify-content: space-between; padding: 0.4rem 0.6rem; background: #f5f7fa; border-radius: 4px; font-size: 0.85rem; }

/* 时间线 */
.timeline { display: flex; flex-direction: column; gap: 0; position: relative; padding-left: 1.5rem; }
.timeline::before { content: ''; position: absolute; left: 5px; top: 4px; bottom: 4px; width: 2px; background: #e0e0e0; }
.timeline-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.4rem 0; position: relative; }
.tl-dot { width: 12px; height: 12px; border-radius: 50%; background: #e0e0e0; border: 2px solid white; flex-shrink: 0; position: absolute; left: -1.2rem; }
.tl-dot.done { background: #4caf50; }
.tl-label { font-size: 0.85rem; color: #666; min-width: 70px; }
.tl-time { font-size: 0.8rem; color: #888; }

/* 详情底部 */
.detail-footer { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #eee; }

/* 分页 */
.pagination { display: flex; align-items: center; gap: 0.5rem; padding: 0.75rem 2rem; background: white; border-top: 1px solid #eee; justify-content: center; flex-wrap: wrap; }
.pagination-info { font-size: 0.8rem; color: #888; margin-right: 0.5rem; }
.btn-page { background: white; border: 1px solid #ddd; color: #333; padding: 0.3rem 0.6rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; min-width: 36px; }
.btn-page:hover { background: #e3f2fd; border-color: #1976d2; color: #1976d2; }
.btn-page.active { background: #1976d2; color: white; border-color: #1976d2; font-weight: bold; }
.btn-page:disabled { opacity: 0.4; cursor: not-allowed; }

/* 状态列表视图 */
.list-view { padding: 0 2rem 2rem; }
.list-view-header { display: flex; align-items: center; gap: 1rem; padding: 1rem 0; border-bottom: 2px solid #1976d2; margin-bottom: 1rem; }
.list-view-header h2 { margin: 0; color: #1976d2; }
.list-count { font-size: 0.9rem; color: #888; font-weight: normal; }
.btn-back { background: white; border: 1px solid #1976d2; color: #1976d2; padding: 0.4rem 0.8rem; border-radius: 4px; cursor: pointer; font-size: 0.85rem; }
.btn-back:hover { background: #e3f2fd; }
.list-table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
.list-table th { background: #f5f7fa; color: #333; font-weight: 600; text-align: left; padding: 0.6rem 0.8rem; font-size: 0.8rem; border-bottom: 2px solid #e0e0e0; }
.list-table td { padding: 0.5rem 0.8rem; border-bottom: 1px solid #f0f0f0; font-size: 0.8rem; vertical-align: middle; }
.list-table tr:last-child td { border-bottom: none; }
.list-table tr:hover { background: #f9fafb; }
.cell-title { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row-actions { display: flex; gap: 0.3rem; flex-wrap: wrap; }
.btn-row-action { background: white; border: 1px solid #ddd; color: #555; padding: 0.2rem 0.5rem; border-radius: 3px; cursor: pointer; font-size: 0.75rem; }
.btn-row-action:hover { background: #e3f2fd; border-color: #1976d2; color: #1976d2; }
.btn-advance { color: #1976d2; border-color: #1976d2; }
.btn-advance:hover { background: #e3f2fd; }
.btn-delete { color: #d32f2f; border-color: #d32f2f; }
.btn-delete:hover { background: #ffebee; }
.empty-state { text-align: center; padding: 3rem; color: #888; font-size: 0.9rem; }
.mini-progress-wrap { display: flex; align-items: center; gap: 0.4rem; }
.mini-progress { flex: 1; height: 4px; background: #e0e0e0; border-radius: 2px; }
.mini-progress-bar { height: 4px; background: #1976d2; border-radius: 2px; }
.mini-progress-text { font-size: 0.7rem; color: #888; white-space: nowrap; }
tr.warning-red td { background: #fff5f5; }
tr.warning-yellow td { background: #fffbf0; }
.list-view .filter-bar { margin-bottom: 1rem; }
.list-view .filter-row { flex-wrap: wrap; }

</style>
