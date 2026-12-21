import pytest

from app.settings import SettingsError, load_settings


@pytest.fixture(autouse=True)
def no_settings_from_the_mac(monkeypatch):
    for name in ("SUPABASE_URL", "AI_CALLS_PER_DAY", "GEMINI_API_KEY", "GEMINI_MODEL"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def env_file(tmp_path):
    def write(text):
        path = tmp_path / ".env.local"
        path.write_text(text)
        return path

    return write


READY = "SUPABASE_URL=https://abc.supabase.co\nGEMINI_API_KEY=test-key\n"


def test_reads_the_file(env_file):
    settings = load_settings(
        env_file(READY + "AI_CALLS_PER_DAY=5\nGEMINI_MODEL=gemini-next\n")
    )

    assert settings.auth_url == "https://abc.supabase.co/auth/v1"
    assert settings.gemini_api_key.get_secret_value() == "test-key"
    assert settings.ai_calls_per_day == 5
    assert settings.gemini_model == "gemini-next"


def test_what_is_used_unless_the_file_says_otherwise(env_file):
    settings = load_settings(env_file(READY))

    assert settings.ai_calls_per_day == 200
    assert settings.gemini_model == "gemini-3.5-flash-lite"


def test_the_gemini_key_never_shows_when_printed(env_file):
    settings = load_settings(env_file(READY))

    assert "test-key" not in repr(settings)


@pytest.mark.parametrize("name", ["SUPABASE_URL", "GEMINI_API_KEY"])
@pytest.mark.parametrize("left_empty", [True, False])
def test_a_missing_or_empty_setting_is_named(env_file, name, left_empty):
    lines = [line for line in READY.splitlines() if not line.startswith(name)]
    if left_empty:
        lines.append(f"{name}=")

    with pytest.raises(SettingsError, match=f"{name} is missing"):
        load_settings(env_file("\n".join(lines)))


def test_no_file_at_all_names_the_settings(tmp_path):
    with pytest.raises(SettingsError) as error:
        load_settings(tmp_path / "no-such-file")

    assert "SUPABASE_URL is missing" in str(error.value)
    assert "GEMINI_API_KEY is missing" in str(error.value)


def test_every_wrong_setting_is_named(env_file):
    with pytest.raises(SettingsError) as error:
        load_settings(env_file("SUPABASE_URL=abc\nAI_CALLS_PER_DAY=-1\n"))

    assert "SUPABASE_URL" in str(error.value)
    assert "AI_CALLS_PER_DAY" in str(error.value)


def test_the_message_never_shows_what_the_file_holds(env_file):
    with pytest.raises(SettingsError) as error:
        load_settings(env_file("GEMINI_API_KEY=secret-key\nSUPABASE_URL=secret-url\n"))

    assert "secret" not in str(error.value)
    # Nothing else is printed with it, such as Pydantic's own message.
    assert error.value.__suppress_context__
