using WebTopNative;
using Xunit;

namespace WebTopNative.Tests
{
    public class ProtocolTests
    {
        [Fact]
        public void ParsesSettingsPostedAsJsonObject()
        {
            var message = MessageProtocol.Parse(
                "{\"type\":\"settings\",\"themeEnabled\":true,\"wallpaper\":\"dusk\",\"opacity\":40,\"blurEnabled\":true,\"showFps\":true,\"showPing\":false,\"notificationsEnabled\":true,\"keepRunningInTray\":false,\"checkUpdatesAutomatically\":true,\"sound\":\"ding\"}");

            Assert.NotNull(message);
            Assert.Equal("settings", message!.Type);
            Assert.True(message.ThemeEnabled);
            Assert.Equal("dusk", message.Wallpaper);
            Assert.Equal(40, message.Opacity);
            Assert.True(message.BlurEnabled);
            Assert.True(message.ShowFps);
            Assert.False(message.ShowPing);
            Assert.False(message.KeepRunningInTray);
            Assert.Equal("ding", message.Sound);
        }

        [Fact]
        public void UnwrapsStringMessageAndQuotedJson()
        {
            var raw = "{\"type\":\"chooseImage\"}";
            Assert.Equal(raw, MessageProtocol.Unwrap(raw, "\"{\\\"type\\\":\\\"chooseImage\\\"}\""));

            var quoted = "\"{\\\"type\\\":\\\"testNotify\\\"}\"";
            var unwrapped = MessageProtocol.Unwrap(null, quoted);
            var message = MessageProtocol.Parse(unwrapped);
            Assert.NotNull(message);
            Assert.Equal("testNotify", message!.Type);
        }

        [Fact]
        public void ObjectJsonFromHostIsUsedWhenMessageIsNotAString()
        {
            var json = MessageProtocol.Unwrap(null, "{\"type\":\"previewSound\"}");
            var message = MessageProtocol.Parse(json);
            Assert.Equal("previewSound", message!.Type);
        }

        [Theory]
        [InlineData("chooseImage")]
        [InlineData("chooseSound")]
        [InlineData("previewSound")]
        [InlineData("testNotify")]
        [InlineData("checkUpdates")]
        [InlineData("saveStructure")]
        [InlineData("copyLog")]
        [InlineData("panelReady")]
        [InlineData("zoomAuto")]
        public void ParsesButtonActions(string type)
        {
            var message = MessageProtocol.Parse("{\"type\":\"" + type + "\"}");
            Assert.NotNull(message);
            Assert.Equal(type, message!.Type);
        }

        [Fact]
        public void ParsesBetaGuiTransitionFromSettings()
        {
            var json = MessageProtocol.Unwrap(null, "{\"type\":\"betaGui\",\"enabled\":true}");
            var message = MessageProtocol.Parse(json);
            Assert.NotNull(message);
            Assert.Equal("betaGui", message!.Type);
            Assert.True(MessageProtocol.ReadBool(message.Raw, "enabled", false));
        }

        [Fact]
        public void FpsMessageIsNotTreatedAsSettings()
        {
            var message = MessageProtocol.Parse("{\"type\":\"fps\",\"fps\":58,\"worstMs\":22.5,\"low1Ms\":19}");
            Assert.NotNull(message);
            Assert.Equal("fps", message!.Type);
            Assert.Equal(58, message.Fps);
            Assert.Equal("22.5", message.WorstMs);
            Assert.False(message.ThemeEnabled);
        }

        [Fact]
        public void ZoomDeltaIsSigned()
        {
            var message = MessageProtocol.Parse("{\"type\":\"zoom\",\"delta\":-10}");
            Assert.Equal(-10, message!.ZoomDelta);
        }

        [Fact]
        public void ParsesAppliedAck()
        {
            var message = MessageProtocol.Parse("{\"type\":\"applied\",\"seq\":4,\"glass\":1}");
            Assert.NotNull(message);
            Assert.Equal("applied", message!.Type);
            Assert.Equal(4, message.Seq);
            Assert.Equal(1, message.Glass);
        }

        [Fact]
        public void SpacedJsonStillReadsBooleans()
        {
            var message = MessageProtocol.Parse("{\"type\": \"settings\", \"themeEnabled\": true, \"opacity\": 70}");
            Assert.True(message!.ThemeEnabled);
            Assert.Equal(70, message.Opacity);
        }
    }
}
