using AutoMapper;
using TravelAgency.Application.Features.Destinations;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class DestinationProfile : Profile
{
    public DestinationProfile()
    {
        CreateMap<CreateDestinationDto, Destination>(MemberList.Source);
        CreateMap<UpdateDestinationDto, Destination>(MemberList.Source);
        CreateMap<Destination, DestinationListItemDto>()
            .ForMember(d => d.CountryName, o => o.MapFrom(s => s.Country!.Name));
        CreateMap<Destination, DestinationDto>()
            .ForMember(d => d.CountryName, o => o.MapFrom(s => s.Country!.Name))
            .ForMember(d => d.Hotels, o => o.Ignore())
            .ForMember(d => d.Tours, o => o.Ignore());
    }
}
