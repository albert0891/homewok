import pytest

from app.settings import SettingsError, load_settings


@pytest.fixture(autouse=True)
def no_settings_from_the_mac(monkeypatch):
    for name in ("SUPABASE_URL", "AI_CALLS_PER_DAY"):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture
def env_file(tmp_path):
    def write(text):
        path = tmp_path / ".env.local"
        path.write_text(text)
        return path

    return write


def test_reads_the_file(env_file):
    settings = load_settings(
        env_file("SUPABASE_URL=https://abc.supabase.co\nAI_CALLS_PER_DAY=5\n")
    )

    assert settings.auth_url == "https://abc.supabase.co/auth/v1"
    assert settings.ai_calls_per_day == 5


def test_the_daily_limit_is_200_unless_the_file_says_otherwise(env_file):
    settings = load_settings(env_file("SUPABASE_URL=https://abc.supabase.co\n"))

    assert settings.ai_calls_per_day == 200


@pytest.mark.parametrize("text", ["", "SUPABASE_URL=\n"])
def test_a_missing_or_empty_setting_is_named(env_file, text):
    with pytest.raises(SettingsError, match="SUPABASE_URL is missing"):
        load_settings(env_file(text))


def test_no_file_at_all_names_the_setting(tmp_path):
    with pytest.raises(SettingsError, match="SUPABASE_URL is missing"):
        load_settings(tmp_path / "no-such-file")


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
