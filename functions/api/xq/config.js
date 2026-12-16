/**
 * POST /api/xq/config — 学勤管家学校配置
 * 
 * Actions:
 * - get: 获取所有配置（所有人可读取）
 * - set: 设置单个配置（管理员可设置任何配置，班主任/科任老师只能设置自己班级的数据）
 * - set_all: 批量设置所有配置（管理员可设置任何配置，班主任/科任老师只能设置自己班级的数据）
 * - delete: 删除配置（仅管理员 吴胜闯）
 * 
 * 权限控制: teacherName === '吴胜闯' 即为管理员
 * 班主任/科任老师可以保存的数据类型:
 * - seating_XXX: 座位表
 * - cadres_XXX: 班干部
 * - class_timetable: 班级课程表（班主任编辑）
 * - personal_timetable: 个人课程表（教师自己编辑）
 * - discipline: 纪律留言
 * - duty: 值日安排
 */
import { jsonResponse, handleOptions, checkEnv, sbSelect, sbInsert, sbUpdate, sbDelete } from '../../_utils.js';

export const onRequestOptions = handleOptions;

const ADMIN_NAME = '吴胜闯';

function isAdmin(body) {
  return body.teacherName === ADMIN_NAME;
}

// 检查是否是教师可以保存的配置键
// 允许: seating_XXX, cadres_XXX, class_timetable, personal_timetable, discipline, duty, repair, collection
function isTeacherAllowedKey(key) {
  if (!key) return false;
  if (key.startsWith('seating_') || key.startsWith('cadres_')) return true;
  // 教师可以保存课程表、纪律留言、值日安排、维修申报、收集数据
  const teacherAllowedKeys = ['class_timetable', 'personal_timetable', 'discipline', 'discipline_hidden', 'duty', 'repair', 'collection', 'user_links', 'xq_used_users', 'jiuzhong_scores'];
  return teacherAllowedKeys.includes(key);
}

// 检查教师是否有权限保存该配置
function canTeacherSave(body, key) {
  // 管理员可以保存任何配置
  if (isAdmin(body)) return true;
  // 非管理员只能保存自己班级的座位表和班干部数据
  if (body.teacherName && isTeacherAllowedKey(key)) return true;
  return false;
}

// 检查教师是否可以更新自己的凭证（仅允许更新自己的条目）
function canUpdateOwnCredential(body, configKey, configData) {
  if (configKey !== 'credentials') return false;
  if (!body.teacherName || !configData) return false;
  
  // 检查 configData 是否只包含教师自己的凭证
  const teacherName = body.teacherName;
  const credentialKeys = Object.keys(configData);
  
  // 只允许更新自己的凭证（configData 只能包含一个键，且必须是教师自己的名字）
  if (credentialKeys.length === 1 && credentialKeys[0] === teacherName) {
    // 确保不包含敏感的管理员字段
    const cred = configData[teacherName];
    if (cred && cred.role === 'admin') return false;
    return true;
  }
  
  return false;
}

export const onRequestPost = async ({ request, env }) => {
  const envErr = checkEnv(env);
  if (envErr) return envErr;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  const { action, configKey, configData, teacherName } = body;

  // ===== GET: 获取所有配置（所有人可读取）=====
  if (action === 'get') {
    const result = await sbSelect(env, 'xq_school_config', 'config_key,config_data,updated_by_name,updated_at', 'order=updated_at.desc');
    if (result.error) {
      return jsonResponse({ error: 'Failed to fetch config', details: result.error }, 500);
    }
    
    const config = {};
    (result.data || []).forEach(row => {
      config[row.config_key] = {
        data: row.config_data,
        updatedBy: row.updated_by_name,
        updatedAt: row.updated_at
      };
    });
    
    return jsonResponse({ ok: true, config });
  }

  // ===== SET: 设置单个配置（管理员可设置任何配置，教师只能设置自己班级的 seating_XXX 或自己的凭证）=====
  if (action === 'set') {
    if (!configKey || !configData) {
      return jsonResponse({ error: 'Missing configKey or configData' }, 400);
    }
    
    // 权限检查
    if (!isAdmin(body) && !canTeacherSave(body, configKey) && !canUpdateOwnCredential(body, configKey, configData)) {
      return jsonResponse({ error: 'Unauthorized: 班主任/科任老师只能保存座位表、班干部、课程表、纪律留言、值日安排数据' }, 403);
    }

    // 特殊处理：教师更新自己的凭证时，需要合并到现有的 credentials 中
    let dataToSave = configData;
    if (configKey === 'credentials' && !isAdmin(body) && canUpdateOwnCredential(body, configKey, configData)) {
      // 获取现有的 credentials
      const existingResult = await sbSelect(env, 'xq_school_config', 'config_data', 'config_key=eq.credentials');
      if (existingResult.error) {
        return jsonResponse({ error: 'Failed to fetch existing credentials', details: existingResult.error }, 500);
      }
      
      let existingCredentials = {};
      if (existingResult.data && existingResult.data.length > 0) {
        existingCredentials = existingResult.data[0].config_data || {};
      }
      
      // 合并教师的凭证更新
      dataToSave = { ...existingCredentials, ...configData };
    }

    /* 常用网址本：所有老师共用一条记录（{老师名: [网址...]}），
       谁保存只动自己那一格，不能把别人的覆盖掉。 */
    if (configKey === 'user_links' && !isAdmin(body) && teacherName) {
      const existLinks = await sbSelect(env, 'xq_school_config', 'config_data', 'config_key=eq.user_links');
      if (!existLinks.error) {
        const all = (existLinks.data && existLinks.data[0] && existLinks.data[0].config_data) || {};
        const mine = (configData && configData[teacherName]) || [];
        dataToSave = Object.assign({}, all);
        dataToSave[teacherName] = Array.isArray(mine) ? mine : [];
      }
    }

    /* 使用记录：所有教师/工人共用一条记录（{姓名: 首次使用时间}）。
       谁使用只写自己那一格，按姓名合并，不能覆盖别人；管理员同样按姓名合并。 */
    if (configKey === 'xq_used_users' && teacherName && configData && typeof configData === 'object') {
      const existUsed = await sbSelect(env, 'xq_school_config', 'config_data', 'config_key=eq.xq_used_users');
      const allUsed = (existUsed.data && existUsed.data[0] && existUsed.data[0].config_data) || {};
      dataToSave = Object.assign({}, allUsed);
      Object.keys(configData).forEach(k => {
        if (isAdmin(body) || k === teacherName) dataToSave[k] = configData[k];
      });
    }

    const updateResult = await sbUpdate(
      env, 
      'xq_school_config', 
      { 
        config_data: dataToSave, 
        updated_by_name: teacherName,
        updated_at: new Date().toISOString()
      }, 
      `config_key=eq.${configKey}`
    );

    if (updateResult.error || !updateResult.data || updateResult.data.length === 0) {
      const insertResult = await sbInsert(env, 'xq_school_config', [{
        config_key: configKey,
        config_data: dataToSave,
        updated_by_name: teacherName
      }]);
      
      if (insertResult.error) {
        return jsonResponse({ error: 'Failed to save config', details: insertResult.error }, 500);
      }
    }

    return jsonResponse({ ok: true });
  }

  // ===== SET_ALL: 批量设置所有配置（管理员可设置任何配置，教师只能设置自己班级的 seating_XXX 和 cadres_XXX）=====
  if (action === 'set_all') {
    const configs = body.configs;
    if (!configs || typeof configs !== 'object') {
      return jsonResponse({ error: 'Missing configs object' }, 400);
    }

    // 权限检查：非管理员只能保存允许的配置键
    if (!isAdmin(body)) {
      const nonAllowedKeys = Object.keys(configs).filter(key => !isTeacherAllowedKey(key));
      if (nonAllowedKeys.length > 0) {
        return jsonResponse({ error: 'Unauthorized: 班主任/科任老师只能保存座位表、班干部、课程表、纪律留言、值日安排数据' }, 403);
      }
    }

    let successCount = 0;
    for (const [key, data] of Object.entries(configs)) {
      let dataToSave = data;
      if (key === 'xq_used_users' && teacherName && data && typeof data === 'object') {
        const existUsed = await sbSelect(env, 'xq_school_config', 'config_data', 'config_key=eq.xq_used_users');
        const allUsed = (existUsed.data && existUsed.data[0] && existUsed.data[0].config_data) || {};
        dataToSave = Object.assign({}, allUsed);
        Object.keys(data).forEach(k => {
          if (isAdmin(body) || k === teacherName) dataToSave[k] = data[k];
        });
      }
      const updateResult = await sbUpdate(
        env,
        'xq_school_config',
        { 
          config_data: dataToSave, 
          updated_by_name: teacherName,
          updated_at: new Date().toISOString()
        },
        `config_key=eq.${key}`
      );

      if (updateResult.error || !updateResult.data || updateResult.data.length === 0) {
        await sbInsert(env, 'xq_school_config', [{
          config_key: key,
          config_data: dataToSave,
          updated_by_name: teacherName
        }]);
      }
      successCount++;
    }

    return jsonResponse({ ok: true, updated: successCount });
  }

  // ===== DELETE: 删除配置（仅管理员）=====
  if (action === 'delete') {
    if (!isAdmin(body)) {
      return jsonResponse({ error: 'Unauthorized: 只有管理员才能修改配置' }, 403);
    }

    if (!configKey) {
      return jsonResponse({ error: 'Missing configKey' }, 400);
    }

    const deleteResult = await sbDelete(env, 'xq_school_config', `config_key=eq.${configKey}`);
    if (deleteResult.error) {
      return jsonResponse({ error: 'Failed to delete config', details: deleteResult.error }, 500);
    }

    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'Invalid action' }, 400);
};
