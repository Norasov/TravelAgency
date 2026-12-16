using AutoMapper;
using TravelAgency.Application;

namespace TravelAgency.Tests.Mapping;

public class MappingProfilesTests
{
    [Fact]
    public void All_profiles_are_valid()
    {
        var configuration = new MapperConfiguration(
            cfg => cfg.AddMaps(typeof(DependencyInjection).Assembly));

        configuration.AssertConfigurationIsValid();
    }
}
