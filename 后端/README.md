# AI 体验中心 - 后端

统一后端（FastAPI），为 ../前端 提供 HTTP API。

## 快速启动

```
pip install -r requirements.txt
python app.py
```

- API: http://localhost:5000
- Swagger 文档: http://localhost:5000/docs
- 健康检查: http://localhost:5000/api/health

## 目录结构

```
后端/
├── app.py              # 入口：路由装配、中间件
├── config.py           # 全局配置
├── schemas.py          # 请求/响应契约定义（所有接口字段集中在此）
├── routers/            # HTTP 路由层（只解析请求、调用service、返回JSON）
│   ├── auth.py
│   ├── face.py
│   ├── voice_synth.py
│   ├── voice_clone.py
│   ├── ocr.py
│   ├── sentiment.py
│   └── database.py
└── services/           # AI 服务层（团队成员在此替换真模型）
    ├── face_service.py
    ├── voice_synth_service.py   # 成员A
    ├── voice_clone_service.py   # 成员A
    ├── ocr_service.py           # 成员B
    └── sentiment_service.py     # 成员C
```

## 默认账号

- admin / admin123
- demo / demo123

## 团队成员接入说明

每个 `services/xxx_service.py` 文件内都有中文注释标注的 TODO 位置，将 mock 逻辑替换为真实模型推理即可。**请保持函数签名、返回字段结构与契约一致。**