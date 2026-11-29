import asyncio
from unittest.mock import patch, AsyncMock, MagicMock
from fastapi import HTTPException
import main


async def test_failed_gemini_request():
    fake_client = MagicMock()
    fake_client.models.generate_content = AsyncMock(
        side_effect=RuntimeError("Simulated provider failure")
    )

    fake_context = MagicMock()
    fake_context.__aenter__ = AsyncMock(
        return_value=fake_client
    )
    fake_context.__aexit__ = AsyncMock(
        return_value=False
    )

    with patch.dict(
        "os.environ",
        {"GEMINI_API_KEY": "offline-test-only"}
    ), patch.object(
        main.genai, "Client"
    ) as mock_client, patch.object(
        main, "log_usage", new_callable=AsyncMock
    ) as mock_log:

        mock_client.return_value.aio = fake_context

        try:
            await main.ask_gemini("Offline test")
        except HTTPException as exc:
            assert exc.status_code == 502
            print("PASS: Provider failure handled correctly")
        else:
            raise AssertionError("Expected HTTP 502")

        mock_log.assert_awaited_once()

        args = mock_log.call_args.args

        assert args[0] == "gemini"
        assert args[2] == "failed"

        print("PASS: Failed request sent to usage logger")
        assert args[4] is None
        assert args[5] is None
        print("PASS: Unknown token counts preserved")
        print("ALL FAILURE TESTS PASSED")


asyncio.run(test_failed_gemini_request())