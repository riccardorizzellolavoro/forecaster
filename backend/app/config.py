from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Forecaster Terminal Quant Engine"
    environment: str = "development"
    database_url: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # External Financial Data Adapters (optional — seed engine activates automatically when unset)
    eodhd_api_key: str = ""
    fmp_api_key: str = ""
    sec_user_agent: str = "ForecasterTerminal/1.0 (research@forecaster.biz)"
    cftc_app_token: str = ""

    # Optional LLM provider for RAG synthesis (strict citation validator always runs post-generation)
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
