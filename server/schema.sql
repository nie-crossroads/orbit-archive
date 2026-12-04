CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '管理员编号',
  username VARCHAR(64) NOT NULL COMMENT '登录名',
  password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_admins_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='后台管理员';

CREATE TABLE IF NOT EXISTS sessions (
  token CHAR(64) NOT NULL COMMENT '登录令牌',
  admin_id INT UNSIGNED NOT NULL COMMENT '管理员编号',
  expires_at DATETIME NOT NULL COMMENT '过期时间',
  PRIMARY KEY (token),
  KEY idx_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_admin FOREIGN KEY (admin_id) REFERENCES admins (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='后台登录会话';

CREATE TABLE IF NOT EXISTS links (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '收藏编号',
  type VARCHAR(32) NOT NULL COMMENT '栏目 id',
  title VARCHAR(200) NOT NULL COMMENT '标题',
  url VARCHAR(500) NOT NULL COMMENT '链接',
  description VARCHAR(500) NOT NULL DEFAULT '' COMMENT '推荐语',
  category VARCHAR(64) NOT NULL DEFAULT '未分类' COMMENT '分类名称',
  tags JSON NOT NULL COMMENT '标签',
  source VARCHAR(200) NOT NULL DEFAULT '' COMMENT '来源',
  author VARCHAR(100) NOT NULL DEFAULT '' COMMENT '作者',
  icon VARCHAR(64) NOT NULL DEFAULT '' COMMENT '图标文件名，相对 logos 目录',
  color VARCHAR(16) NOT NULL DEFAULT '#24354c' COMMENT '卡片底色',
  published_at DATE NOT NULL COMMENT '收录日期',
  status ENUM('published', 'hidden') NOT NULL DEFAULT 'published' COMMENT '上架状态：published 上架，hidden 下架',
  sort INT NOT NULL DEFAULT 0 COMMENT '同一分类中的显示顺序',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_links_public (status, published_at, id),
  KEY idx_links_order (type, category, sort, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='收藏';

CREATE TABLE IF NOT EXISTS sections (
  id VARCHAR(32) NOT NULL COMMENT '栏目 id',
  nav VARCHAR(32) NOT NULL COMMENT '导航显示名',
  sort INT NOT NULL DEFAULT 0 COMMENT '导航顺序',
  visible TINYINT(1) NOT NULL DEFAULT 1 COMMENT '是否在收藏馆显示：1 显示，0 隐藏',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  KEY idx_sections_order (sort, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='栏目';

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分类编号',
  type VARCHAR(32) NOT NULL COMMENT '所属栏目 id',
  name VARCHAR(64) NOT NULL COMMENT '分类名称',
  sort INT NOT NULL DEFAULT 0 COMMENT '栏目内的显示顺序',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_categories_type_name (type, name),
  KEY idx_categories_order (type, sort, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='分类';

CREATE TABLE IF NOT EXISTS collect_runs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '执行编号',
  source_key VARCHAR(64) NOT NULL COMMENT '来源标识',
  status ENUM('running', 'ok', 'failed') NOT NULL COMMENT '执行状态：running 进行中，ok 完成，failed 失败',
  found_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '本次新入库条数',
  error VARCHAR(500) NOT NULL DEFAULT '' COMMENT '失败原因',
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '开始时间',
  finished_at DATETIME NULL COMMENT '结束时间',
  PRIMARY KEY (id),
  KEY idx_collect_runs_source (source_key, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='采集执行记录';

CREATE TABLE IF NOT EXISTS collect_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '候选编号',
  run_id INT UNSIGNED NOT NULL COMMENT '所属执行编号',
  source_key VARCHAR(64) NOT NULL COMMENT '来源标识',
  external_id VARCHAR(200) NOT NULL COMMENT '来源侧编号，GitHub 为 owner/repo',
  url VARCHAR(500) NOT NULL COMMENT '链接',
  title VARCHAR(200) NOT NULL COMMENT '标题',
  author VARCHAR(100) NOT NULL DEFAULT '' COMMENT '作者',
  raw_text TEXT NOT NULL COMMENT '送去生成摘要的原文',
  summary VARCHAR(500) NOT NULL DEFAULT '' COMMENT '模型生成的摘要',
  metrics JSON NOT NULL COMMENT '来源指标，如星数和语言',
  status ENUM('pending', 'published', 'ignored') NOT NULL DEFAULT 'pending' COMMENT '审核状态：pending 待确认，published 已发布，ignored 已忽略',
  link_id INT UNSIGNED NULL COMMENT '发布后对应的收藏编号',
  error VARCHAR(500) NOT NULL DEFAULT '' COMMENT '摘要失败原因',
  fetched_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_collect_source_external (source_key, external_id),
  KEY idx_collect_url (url),
  KEY idx_collect_status (status, fetched_at, id),
  KEY idx_collect_run (run_id),
  CONSTRAINT fk_collect_run FOREIGN KEY (run_id) REFERENCES collect_runs (id),
  CONSTRAINT fk_collect_link FOREIGN KEY (link_id) REFERENCES links (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='待确认的采集候选';
